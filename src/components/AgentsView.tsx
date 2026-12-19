import { useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Play,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { AgentProfile, AgentRunRecord, AgentStepRun } from '../lib/agents';
import { createId } from '../lib/conversations';
import { CopyDictionary, Locale } from '../lib/i18n';
import { MODELS, ModelId } from '../lib/models';
import { ViewHeader } from './ViewHeader';

interface AgentsViewProps {
  agents: AgentProfile[];
  onSaveAgent: (agent: AgentProfile) => void;
  onCreateAgent: (agent: AgentProfile) => void;
  onDeleteAgent: (id: string) => void;
  onLaunchAgentChat: (agent: AgentProfile) => void;
  onRecordUsage: (entry: {
    category: 'agent';
    modelId: string;
    inputText: string;
    outputText: string;
    durationMs: number;
    ok: boolean;
    error?: string;
  }) => void;
  onPushNotification: (level: 'info' | 'warning' | 'error' | 'approval', title: string, body: string) => void;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

async function runSingleCompletion(
  modelId: string,
  systemInstruction: string,
  prompt: string,
  signal: AbortSignal
): Promise<{ ok: boolean; text: string; error?: string; durationMs: number }> {
  const started = Date.now();
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        modelId: MODELS.some((m) => m.id === modelId) ? modelId : 'gemini-helium',
        thinkingLevel: 'medium',
        systemInstruction,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return {
        ok: false,
        text: '',
        error: data.error || `HTTP ${res.status}`,
        durationMs: Date.now() - started,
      };
    }
    const reader = res.body?.getReader();
    if (!reader) return { ok: false, text: '', error: 'Stream unavailable.', durationMs: Date.now() - started };
    const decoder = new TextDecoder();
    let buffer = '';
    let output = '';
    let streamError: string | undefined;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        try {
          const evt = JSON.parse(trimmed.slice(5).trim()) as { type: string; text?: string; error?: string };
          if (evt.type === 'delta' && evt.text) output += evt.text;
          if (evt.type === 'error' && evt.error) streamError = evt.error;
        } catch {
          // ignore malformed chunk
        }
      }
    }
    return {
      ok: !streamError,
      text: output,
      error: streamError,
      durationMs: Date.now() - started,
    };
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      return { ok: false, text: '', error: 'Cancelled by user.', durationMs: Date.now() - started };
    }
    return { ok: false, text: '', error: 'Network error.', durationMs: Date.now() - started };
  }
}

export function AgentsView({
  agents,
  onSaveAgent,
  onCreateAgent,
  onDeleteAgent,
  onLaunchAgentChat,
  onRecordUsage,
  onPushNotification,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: AgentsViewProps) {
  const [tab, setTab] = useState<'directory' | 'orchestrator'>('directory');
  const [selectedId, setSelectedId] = useState<string>(agents[0]?.id ?? '');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [savedNotice, setSavedNotice] = useState(false);

  // Orchestrator state
  const [goal, setGoal] = useState('');
  const [selectedTeam, setSelectedTeam] = useState<string[]>([
    'agent_pm',
    'agent_architect',
    'agent_security',
    'agent_docs',
  ]);
  const [activeRun, setActiveRun] = useState<AgentRunRecord | null>(null);
  const [running, setRunning] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const selectedAgent = agents.find((a) => a.id === selectedId) ?? agents[0];
  const filteredAgents = agents.filter(
    (a) => categoryFilter === 'all' || a.category === categoryFilter
  );

  const handleCreateCustom = () => {
    const custom: AgentProfile = {
      id: createId('agent'),
      name: 'Custom Specialist',
      role: 'User-defined role and workflow instructions',
      category: 'custom',
      modelId: 'gemini-helium',
      thinkingLevel: 'medium',
      systemInstruction: 'Define how this agent should reason, format outputs, and use tools.',
      tools: ['memory', 'knowledge-search'],
      memoryEnabled: true,
      requiresApprovalForWrites: true,
      isCustom: true,
      updatedAt: Date.now(),
    };
    onCreateAgent(custom);
    setSelectedId(custom.id);
    setTab('directory');
  };

  const toggleTeamAgent = (id: string) => {
    setSelectedTeam((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].slice(0, 6)
    );
  };

  const executeRun = async (stepsInput: AgentStepRun[], goalText: string, startIndex = 0) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);

    const steps = [...stepsInput];
    let contextSoFar = '';
    for (let i = 0; i < startIndex; i++) {
      if (steps[i].output) {
        contextSoFar += `\n\n### ${steps[i].agentName}\n${steps[i].output}`;
      }
    }

    for (let i = startIndex; i < steps.length; i++) {
      if (controller.signal.aborted) break;
      const step = steps[i];
      const profile = agents.find((a) => a.id === step.agentId);

      if (step.requiresApproval && step.status !== 'pending' && step.status === 'awaiting-approval') {
        // already approved when resumed
      } else if (profile?.requiresApprovalForWrites && i > 0 && step.status === 'pending') {
        steps[i] = { ...step, status: 'awaiting-approval' };
        setActiveRun({
          id: activeRun?.id || createId('run'),
          goal: goalText,
          createdAt: Date.now(),
          status: 'paused',
          steps: [...steps],
        });
        onPushNotification(
          'approval',
          `Approval needed: ${step.agentName}`,
          `Paused multi-agent plan before executing step ${i + 1}.`
        );
        setRunning(false);
        return;
      }

      steps[i] = { ...step, status: 'running' };
      setActiveRun({
        id: activeRun?.id || createId('run'),
        goal: goalText,
        createdAt: Date.now(),
        status: 'running',
        steps: [...steps],
      });

      const prompt = `Overall goal:\n${goalText}\n\nPrior agent outputs:${contextSoFar || ' (none yet)'}\n\nYour assignment (${step.agentName}):\n${step.task}\nProvide a concise, actionable contribution.`;
      const res = await runSingleCompletion(
        step.modelId,
        profile?.systemInstruction || 'Be thorough and concise.',
        prompt,
        controller.signal
      );

      onRecordUsage({
        category: 'agent',
        modelId: step.modelId,
        inputText: prompt,
        outputText: res.text,
        durationMs: res.durationMs,
        ok: res.ok,
        error: res.error,
      });

      if (res.ok) {
        steps[i] = {
          ...step,
          status: 'completed',
          output: res.text,
          durationMs: res.durationMs,
        };
        contextSoFar += `\n\n### ${step.agentName}\n${res.text}`;
      } else {
        steps[i] = {
          ...step,
          status: 'failed',
          error: res.error,
          durationMs: res.durationMs,
        };
        setActiveRun({
          id: activeRun?.id || createId('run'),
          goal: goalText,
          createdAt: Date.now(),
          status: 'failed',
          steps: [...steps],
        });
        onPushNotification('error', `Agent step failed: ${step.agentName}`, res.error || 'Unknown error');
        setRunning(false);
        return;
      }
    }

    setActiveRun({
      id: activeRun?.id || createId('run'),
      goal: goalText,
      createdAt: Date.now(),
      status: controller.signal.aborted ? 'cancelled' : 'completed',
      steps: [...steps],
    });
    if (!controller.signal.aborted) {
      onPushNotification('info', 'Multi-agent run completed', `Completed ${steps.length} steps for "${goalText.slice(0, 60)}".`);
    }
    setRunning(false);
  };

  const startOrchestration = () => {
    if (!goal.trim() || selectedTeam.length === 0) return;
    const steps: AgentStepRun[] = selectedTeam.map((id) => {
      const a = agents.find((item) => item.id === id) ?? agents[0];
      return {
        id: createId('step'),
        agentId: a.id,
        agentName: a.name,
        modelId: a.modelId,
        task: a.role,
        status: 'pending',
        output: '',
        requiresApproval: a.requiresApprovalForWrites,
      };
    });
    void executeRun(steps, goal.trim(), 0);
  };

  const approveNextStep = () => {
    if (!activeRun) return;
    const idx = activeRun.steps.findIndex((s) => s.status === 'awaiting-approval');
    if (idx === -1) return;
    const updated = [...activeRun.steps];
    updated[idx] = { ...updated[idx], status: 'pending', requiresApproval: false };
    void executeRun(updated, activeRun.goal, idx);
  };

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-canvas">
      <ViewHeader
        title="Agents & Orchestration"
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
        actions={
          <button
            type="button"
            onClick={handleCreateCustom}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New agent</span>
          </button>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-4 py-2.5 lg:px-8">
          <div className="flex items-center gap-1 rounded-lg bg-subtle p-1">
            <button
              type="button"
              onClick={() => setTab('directory')}
              className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap ${
                tab === 'directory' ? 'bg-surface text-ink surface-shadow' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Specialized Agents ({agents.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('orchestrator')}
              className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap ${
                tab === 'orchestrator' ? 'bg-surface text-ink surface-shadow' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Multi-Agent Runner
            </button>
          </div>
        </div>

        {tab === 'directory' ? (
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <div className="flex w-full shrink-0 flex-col border-b border-line bg-subtle/40 md:w-[310px] md:border-b-0 md:border-e">
              <div className="flex flex-wrap gap-1 border-b border-line p-3">
                {['all', 'core', 'engineering', 'research', 'creative', 'operations', 'custom'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded px-2 py-1 text-[11.5px] font-medium capitalize ${
                      categoryFilter === cat
                        ? 'bg-accent-soft text-accent'
                        : 'text-ink-secondary hover:bg-hover'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="max-h-[260px] flex-1 overflow-y-auto md:max-h-none">
                <ul className="divide-y divide-line">
                  {filteredAgents.map((agent) => (
                    <li key={agent.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(agent.id)}
                        className={`block w-full px-4 py-3 text-start transition-colors ${
                          selectedAgent?.id === agent.id ? 'bg-surface' : 'hover:bg-hover/60'
                        }`}
                      >
                        <div className="truncate text-[13.5px] font-medium text-ink">
                          {agent.name}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-ink-muted">
                          {agent.category} · {agent.modelId}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-6 lg:px-10 lg:py-8">
              {selectedAgent && (
                <div className="mx-auto max-w-[680px] space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                    <div>
                      <h2 className="font-display text-[19px] font-semibold text-ink">
                        {selectedAgent.name}
                      </h2>
                      <p className="mt-0.5 text-[13px] text-ink-secondary">{selectedAgent.role}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedAgent.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteAgent(selectedAgent.id)}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-line px-2.5 text-[12px] text-ink-secondary hover:text-status-err"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onLaunchAgentChat(selectedAgent)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover whitespace-nowrap"
                      >
                        <span>Open in chat</span>
                        <ArrowRight className={`h-3.5 w-3.5 ${locale === 'ar' ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="agent-name" className="block text-[12.5px] font-medium text-ink">
                        Agent name
                      </label>
                      <input
                        id="agent-name"
                        value={selectedAgent.name}
                        onChange={(e) => onSaveAgent({ ...selectedAgent, name: e.target.value })}
                        className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-3 text-[13px] text-ink"
                      />
                    </div>
                    <div>
                      <label htmlFor="agent-model" className="block text-[12.5px] font-medium text-ink">
                        Assigned model
                      </label>
                      <select
                        id="agent-model"
                        value={selectedAgent.modelId}
                        onChange={(e) => onSaveAgent({ ...selectedAgent, modelId: e.target.value as ModelId })}
                        className="mt-1 h-9 w-full rounded-lg border border-line bg-surface px-3 text-[13px] text-ink"
                      >
                        {MODELS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                        {!MODELS.some((m) => m.id === selectedAgent.modelId) && (
                          <option value={selectedAgent.modelId}>{selectedAgent.modelId}</option>
                        )}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="agent-instructions" className="block text-[12.5px] font-medium text-ink">
                      System instructions
                    </label>
                    <textarea
                      id="agent-instructions"
                      rows={5}
                      value={selectedAgent.systemInstruction}
                      onChange={(e) =>
                        onSaveAgent({ ...selectedAgent, systemInstruction: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-line bg-surface p-3 text-[13.5px] leading-[1.6] text-ink"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-6 border-t border-line pt-4 text-[13px]">
                    <label className="flex items-center gap-2 text-ink">
                      <input
                        type="checkbox"
                        checked={selectedAgent.memoryEnabled}
                        onChange={(e) =>
                          onSaveAgent({ ...selectedAgent, memoryEnabled: e.target.checked })
                        }
                      />
                      <span>Enable long-term memory</span>
                    </label>
                    <label className="flex items-center gap-2 text-ink">
                      <input
                        type="checkbox"
                        checked={selectedAgent.requiresApprovalForWrites}
                        onChange={(e) =>
                          onSaveAgent({
                            ...selectedAgent,
                            requiresApprovalForWrites: e.target.checked,
                          })
                        }
                      />
                      <span>Pause for approval in multi-agent runs</span>
                    </label>
                  </div>

                  <div className="border-t border-line pt-4">
                    <div className="text-[12px] font-medium text-ink-muted">Assigned tools</div>
                    <p className="mt-1 text-[13px] text-ink-secondary">
                      {selectedAgent.tools.join(' · ') || 'None assigned'}
                    </p>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveAgent({ ...selectedAgent, updatedAt: Date.now() });
                        setSavedNotice(true);
                        window.setTimeout(() => setSavedNotice(false), 1500);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-4 text-[13px] font-medium text-ink hover:bg-hover"
                    >
                      {savedNotice ? <Check className="h-4 w-4 text-status-ok" /> : null}
                      <span>{savedNotice ? 'Saved' : 'Save agent config'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-4 py-6 lg:px-8 lg:py-8">
            <div className="mx-auto max-w-[920px] space-y-6">
              <div>
                <label htmlFor="orch-goal" className="block text-[13px] font-medium text-ink">
                  High-level goal
                </label>
                <textarea
                  id="orch-goal"
                  rows={3}
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="Describe the objective to execute across selected specialized agents…"
                  className="mt-1.5 w-full rounded-xl border border-line bg-surface p-3.5 text-[14px] text-ink"
                />
              </div>

              <div>
                <div className="mb-2 text-[12.5px] font-medium text-ink-secondary">
                  Select agent pipeline order (up to 6)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {agents.map((a) => {
                    const orderIdx = selectedTeam.indexOf(a.id);
                    const picked = orderIdx !== -1;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => toggleTeamAgent(a.id)}
                        className={`rounded-md border px-2.5 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors ${
                          picked
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-line bg-surface text-ink-secondary hover:bg-hover'
                        }`}
                      >
                        {picked ? `${orderIdx + 1}. ` : ''}
                        {a.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {running ? (
                  <button
                    type="button"
                    onClick={() => {
                      abortRef.current?.abort();
                      setRunning(false);
                    }}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-4 text-[13px] font-medium text-canvas"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Cancel run</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!goal.trim() || selectedTeam.length === 0}
                    onClick={startOrchestration}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Run multi-agent plan</span>
                  </button>
                )}
              </div>

              {activeRun && (
                <div className="space-y-3 border-t border-line pt-6">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold text-ink">Execution trace · {activeRun.status}</span>
                    {activeRun.status === 'paused' && (
                      <button
                        type="button"
                        onClick={approveNextStep}
                        className="h-8 rounded-lg bg-accent px-3 text-[12.5px] font-medium text-accent-ink"
                      >
                        Approve & continue
                      </button>
                    )}
                  </div>
                  {activeRun.steps.map((step, i) => (
                    <div key={step.id} className="rounded-lg border border-line bg-surface p-4">
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <div className="font-medium text-ink">
                          {i + 1}. {step.agentName}
                          <span className="ms-2 font-mono text-[11.5px] font-normal text-ink-muted">
                            {step.modelId}
                          </span>
                        </div>
                        <span className="text-[12px] text-ink-muted tabular-nums">
                          {step.status}
                          {step.durationMs ? ` · ${step.durationMs} ms` : ''}
                        </span>
                      </div>
                      {step.error && (
                        <p className="mt-2 text-[13px] text-status-err">{step.error}</p>
                      )}
                      {step.output && (
                        <pre className="mt-3 max-h-[260px] overflow-auto whitespace-pre-wrap rounded-md bg-subtle p-3 font-sans text-[13px] leading-[1.6] text-ink">
                          {step.output}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
