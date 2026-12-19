import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Download,
  Play,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { ApiConnection } from '../lib/apiHub';
import { AgentProfile } from '../lib/agents';
import { createId } from '../lib/conversations';
import { CopyDictionary, Locale } from '../lib/i18n';
import { MODELS } from '../lib/models';
import {
  WorkflowDefinition,
  WorkflowNode,
  WorkflowNodeLog,
  WorkflowNodeType,
  evaluateCondition,
  interpolateTemplate,
  orderWorkflowNodes,
} from '../lib/workflows';
import { ViewHeader } from './ViewHeader';

interface WorkflowsViewProps {
  workflows: WorkflowDefinition[];
  onSaveWorkflows: (next: WorkflowDefinition[]) => void;
  agents: AgentProfile[];
  apiConnections: ApiConnection[];
  onRecordUsage: (entry: {
    category: 'workflow';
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

const NODE_TYPES: Array<{ type: WorkflowNodeType; label: string }> = [
  { type: 'trigger', label: 'Trigger' },
  { type: 'prompt', label: 'Prompt' },
  { type: 'agent', label: 'Agent' },
  { type: 'api', label: 'API Call' },
  { type: 'condition', label: 'Condition' },
  { type: 'approval', label: 'Approval' },
  { type: 'output', label: 'Output' },
];

async function executeChatCall(
  modelId: string,
  systemInstruction: string,
  prompt: string,
  signal: AbortSignal
): Promise<{ ok: boolean; text: string; durationMs: number; error?: string }> {
  const started = Date.now();
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        modelId,
        thinkingLevel: 'medium',
        systemInstruction,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return { ok: false, text: '', durationMs: Date.now() - started, error: data?.error || `HTTP ${res.status}` };
    }
    const reader = res.body?.getReader();
    if (!reader) return { ok: false, text: '', durationMs: Date.now() - started, error: 'Stream unavailable' };
    const decoder = new TextDecoder();
    let buffer = '';
    let text = '';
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
          const ev = JSON.parse(trimmed.slice(5).trim()) as { type: string; text?: string; error?: string };
          if (ev.type === 'delta' && ev.text) text += ev.text;
          if (ev.type === 'error' && ev.error) return { ok: false, text, durationMs: Date.now() - started, error: ev.error };
        } catch {
          // ignore partial SSE chunk
        }
      }
    }
    return { ok: true, text, durationMs: Date.now() - started };
  } catch (err) {
    return { ok: false, text: '', durationMs: Date.now() - started, error: (err as Error).message };
  }
}

export function WorkflowsView({
  workflows,
  onSaveWorkflows,
  agents,
  apiConnections,
  onRecordUsage,
  onPushNotification,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: WorkflowsViewProps) {
  const [selectedId, setSelectedId] = useState(workflows[0]?.id ?? '');
  const [selectedNodeId, setSelectedNodeId] = useState(workflows[0]?.nodes[0]?.id ?? '');
  const [runInput, setRunInput] = useState('Compare REST vs GraphQL for a mobile banking API.');
  const [running, setRunning] = useState(false);
  const [pausedAtIndex, setPausedAtIndex] = useState<number | null>(null);
  const [logs, setLogs] = useState<WorkflowNodeLog[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const contextRef = useRef<{ input: string; previous: string; outputs: Record<string, string> }>({
    input: '',
    previous: '',
    outputs: {},
  });

  const active = workflows.find((w) => w.id === selectedId) ?? workflows[0] ?? null;
  const orderedNodes = active ? orderWorkflowNodes(active.nodes, active.edges) : [];
  const selectedNode = orderedNodes.find((n) => n.id === selectedNodeId) ?? orderedNodes[0] ?? null;

  const updateActive = (updater: (wf: WorkflowDefinition) => WorkflowDefinition) => {
    if (!active) return;
    onSaveWorkflows(workflows.map((w) => (w.id === active.id ? updater({ ...w, updatedAt: Date.now() }) : w)));
  };

  const rewireChain = (nodes: WorkflowNode[]) =>
    nodes.slice(0, -1).map((n, idx) => ({ id: `e_${n.id}_${nodes[idx + 1].id}`, from: n.id, to: nodes[idx + 1].id }));

  const handleAddNode = (type: WorkflowNodeType) => {
    if (!active) return;
    const node: WorkflowNode = {
      id: createId('node'),
      type,
      title: `New ${type}`,
      config:
        type === 'prompt'
          ? { modelId: 'gemini-helium', promptTemplate: '{{prev}}', systemInstruction: '' }
          : type === 'agent'
            ? { agentId: agents[0]?.id, promptTemplate: '{{prev}}' }
            : type === 'api'
              ? { apiConnectionId: apiConnections[0]?.id }
              : {},
      x: 24 + active.nodes.length * 220,
      y: 80,
    };
    const nextNodes = [...orderedNodes, node];
    updateActive((wf) => ({ ...wf, nodes: nextNodes, edges: rewireChain(nextNodes) }));
    setSelectedNodeId(node.id);
  };

  const handleMoveNode = (index: number, delta: number) => {
    if (!active) return;
    const target = index + delta;
    if (target < 0 || target >= orderedNodes.length) return;
    const next = [...orderedNodes];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    updateActive((wf) => ({ ...wf, nodes: next, edges: rewireChain(next) }));
  };

  const handleRemoveNode = (id: string) => {
    if (!active) return;
    const next = orderedNodes.filter((n) => n.id !== id);
    updateActive((wf) => ({ ...wf, nodes: next, edges: rewireChain(next) }));
  };

  const handleNewWorkflow = () => {
    const wf: WorkflowDefinition = {
      id: createId('wf'),
      name: 'Untitled Workflow',
      description: 'Sequential automation flow',
      nodes: [
        { id: createId('n'), type: 'trigger', title: 'Input Trigger', config: {}, x: 24, y: 80 },
        { id: createId('n'), type: 'prompt', title: 'Process Step', config: { modelId: 'gemini-helium', promptTemplate: '{{input}}' }, x: 240, y: 80 },
        { id: createId('n'), type: 'output', title: 'Final Output', config: {}, x: 460, y: 80 },
      ],
      edges: [],
      updatedAt: Date.now(),
    };
    wf.edges = rewireChain(wf.nodes);
    onSaveWorkflows([wf, ...workflows]);
    setSelectedId(wf.id);
    setSelectedNodeId(wf.nodes[0].id);
    setLogs([]);
  };

  const handleExport = () => {
    if (!active) return;
    const blob = new Blob([JSON.stringify(active, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${active.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runFromIndex = async (startIndex: number) => {
    if (!active || orderedNodes.length === 0) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setPausedAtIndex(null);

    const ctx = contextRef.current;

    for (let i = startIndex; i < orderedNodes.length; i++) {
      if (controller.signal.aborted) break;
      const node = orderedNodes[i];
      setLogs((prev) =>
        prev.map((l) => (l.nodeId === node.id ? { ...l, status: 'running' } : l))
      );

      const started = Date.now();
      if (node.type === 'trigger') {
        const out = node.config.promptTemplate
          ? interpolateTemplate(node.config.promptTemplate, ctx)
          : ctx.input;
        ctx.outputs[node.id] = out;
        ctx.previous = out;
        setLogs((prev) =>
          prev.map((l) => (l.nodeId === node.id ? { ...l, status: 'completed', output: out, durationMs: Date.now() - started } : l))
        );
      } else if (node.type === 'approval') {
        setLogs((prev) =>
          prev.map((l) =>
            l.nodeId === node.id
              ? { ...l, status: 'awaiting-approval', output: node.config.approvalNote || 'Approve to continue.', durationMs: 0 }
              : l
          )
        );
        setPausedAtIndex(i);
        setRunning(false);
        onPushNotification('approval', `Workflow paused: ${active.name}`, `Approval required at "${node.title}".`);
        return;
      } else if (node.type === 'condition') {
        const passed = evaluateCondition(ctx.previous, node.config.conditionContains);
        setLogs((prev) =>
          prev.map((l) =>
            l.nodeId === node.id
              ? { ...l, status: passed ? 'completed' : 'skipped', output: passed ? 'Condition matched' : 'Condition not matched — stopping remaining steps', durationMs: Date.now() - started }
              : l
          )
        );
        if (!passed) break;
      } else if (node.type === 'prompt' || node.type === 'agent') {
        const agent = node.type === 'agent' ? agents.find((a) => a.id === node.config.agentId) : undefined;
        const modelId = agent?.modelId || node.config.modelId || 'gemini-helium';
        const sys = agent?.systemInstruction || node.config.systemInstruction || '';
        const prompt = interpolateTemplate(node.config.promptTemplate || '{{prev}}', ctx);
        const res = await executeChatCall(modelId, sys, prompt, controller.signal);
        onRecordUsage({
          category: 'workflow',
          modelId,
          inputText: prompt,
          outputText: res.text,
          durationMs: res.durationMs,
          ok: res.ok,
          error: res.error,
        });
        if (!res.ok) {
          setLogs((prev) =>
            prev.map((l) => (l.nodeId === node.id ? { ...l, status: 'failed', output: res.error || 'Failed', durationMs: res.durationMs } : l))
          );
          setRunning(false);
          onPushNotification('error', `Workflow failed: ${active.name}`, res.error || node.title);
          return;
        }
        ctx.outputs[node.id] = res.text;
        ctx.previous = res.text;
        setLogs((prev) =>
          prev.map((l) => (l.nodeId === node.id ? { ...l, status: 'completed', output: res.text, durationMs: res.durationMs } : l))
        );
      } else if (node.type === 'api') {
        const conn = apiConnections.find((c) => c.id === node.config.apiConnectionId);
        if (!conn) {
          setLogs((prev) =>
            prev.map((l) => (l.nodeId === node.id ? { ...l, status: 'failed', output: 'No API connection selected.', durationMs: 0 } : l))
          );
          setRunning(false);
          return;
        }
        const url = `${conn.baseUrl.replace(/\/+$/, '')}/${conn.endpoint.replace(/^\/+/, '')}`;
        try {
          const res = await fetch('/api/hub/proxy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              url,
              method: conn.method,
              headers: conn.headers,
              body: conn.defaultBody,
              authType: conn.authType,
              envVarName: conn.envVarName,
              authHeaderName: conn.authHeaderName,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as { ok?: boolean; body?: string; error?: string; durationMs?: number };
          const out = data.body || data.error || '';
          ctx.outputs[node.id] = out;
          ctx.previous = out;
          setLogs((prev) =>
            prev.map((l) => (l.nodeId === node.id ? { ...l, status: data.ok ? 'completed' : 'failed', output: out.slice(0, 1200), durationMs: data.durationMs ?? Date.now() - started } : l))
          );
          if (!data.ok) {
            setRunning(false);
            return;
          }
        } catch (err) {
          setLogs((prev) =>
            prev.map((l) => (l.nodeId === node.id ? { ...l, status: 'failed', output: (err as Error).message, durationMs: Date.now() - started } : l))
          );
          setRunning(false);
          return;
        }
      } else {
        setLogs((prev) =>
          prev.map((l) => (l.nodeId === node.id ? { ...l, status: 'completed', output: ctx.previous, durationMs: Date.now() - started } : l))
        );
      }
    }

    setRunning(false);
    onPushNotification('info', `Workflow completed: ${active.name}`, `${orderedNodes.length} steps finished.`);
  };

  const handleStart = () => {
    if (!active) return;
    contextRef.current = { input: runInput, previous: runInput, outputs: {} };
    setLogs(
      orderedNodes.map((n) => ({
        nodeId: n.id,
        nodeTitle: n.title,
        status: 'pending',
        output: '',
        durationMs: 0,
        timestamp: Date.now(),
      }))
    );
    void runFromIndex(0);
  };

  const handleApproveContinue = () => {
    if (pausedAtIndex === null) return;
    const node = orderedNodes[pausedAtIndex];
    setLogs((prev) =>
      prev.map((l) => (l.nodeId === node.id ? { ...l, status: 'completed', output: 'Approved by user.' } : l))
    );
    void runFromIndex(pausedAtIndex + 1);
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <ViewHeader
        title={copy.nav.workflows}
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
        actions={
          <>
            {active && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const dup: WorkflowDefinition = { ...active, id: createId('wf'), name: `${active.name} (Copy)`, updatedAt: Date.now() };
                    onSaveWorkflows([dup, ...workflows]);
                    setSelectedId(dup.id);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-[12.5px] text-ink-secondary hover:bg-hover whitespace-nowrap shrink-0"
                >
                  <Copy className="h-3.5 w-3.5" /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-[12.5px] text-ink-secondary hover:bg-hover whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" /> Export
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleNewWorkflow}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> New workflow
            </button>
          </>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
          {/* Workflow picker & run bar */}
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface p-3.5">
            <select
              value={active?.id ?? ''}
              onChange={(e) => {
                setSelectedId(e.target.value);
                setLogs([]);
                setPausedAtIndex(null);
              }}
              className="h-9 rounded-md border border-line bg-canvas px-3 text-[13px] font-medium text-ink"
            >
              {workflows.map((wf) => (
                <option key={wf.id} value={wf.id}>{wf.name}</option>
              ))}
            </select>
            <input
              type="text"
              value={runInput}
              onChange={(e) => setRunInput(e.target.value)}
              placeholder="Input text for {{input}}..."
              className="h-9 min-w-[200px] flex-1 rounded-md border border-line bg-canvas px-3 text-[13px] text-ink"
            />
            {running ? (
              <button
                type="button"
                onClick={() => {
                  abortRef.current?.abort();
                  setRunning(false);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-canvas px-3.5 text-[13px] text-ink hover:bg-hover whitespace-nowrap shrink-0"
              >
                <Square className="h-3.5 w-3.5" /> Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5" /> Run workflow
              </button>
            )}
          </div>

          {pausedAtIndex !== null && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent/40 bg-accent-soft px-4 py-3">
              <p className="text-[13px] text-ink">
                Paused at approval gate <strong>{orderedNodes[pausedAtIndex]?.title}</strong>.
              </p>
              <button
                type="button"
                onClick={handleApproveContinue}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-[12.5px] font-medium text-accent-ink hover:bg-accent-hover whitespace-nowrap shrink-0"
              >
                <Check className="h-3.5 w-3.5" /> Approve & continue
              </button>
            </div>
          )}

          {/* Ordered visual node pipeline */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13px] font-medium text-ink">Pipeline nodes ({orderedNodes.length})</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                {NODE_TYPES.map((nt) => (
                  <button
                    key={nt.type}
                    type="button"
                    onClick={() => handleAddNode(nt.type)}
                    className="h-7 rounded-md border border-line bg-surface px-2 text-[11.5px] text-ink-secondary hover:bg-hover hover:text-ink whitespace-nowrap shrink-0"
                  >
                    + {nt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-stretch gap-2 overflow-x-auto rounded-lg border border-line bg-canvas p-4">
              {orderedNodes.map((node, index) => {
                const log = logs.find((l) => l.nodeId === node.id);
                const isSelected = selectedNode?.id === node.id;
                return (
                  <div key={node.id} className="flex shrink-0 items-center gap-2">
                    <div
                      onClick={() => setSelectedNodeId(node.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === 'Enter' && setSelectedNodeId(node.id)}
                      className={`w-[210px] cursor-pointer rounded-lg border bg-surface p-3 text-start transition-colors ${
                        isSelected ? 'border-accent surface-shadow' : 'border-line hover:border-ink-muted'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] font-mono uppercase text-ink-muted">
                        <span>{node.type}</span>
                        {log && (
                          <span
                            className={
                              log.status === 'completed'
                                ? 'text-status-ok'
                                : log.status === 'failed'
                                  ? 'text-status-err'
                                  : log.status === 'awaiting-approval'
                                    ? 'text-accent'
                                    : ''
                            }
                          >
                            {log.status}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-[13px] font-medium text-ink">{node.title}</p>
                      <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2">
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveNode(index, -1);
                            }}
                            disabled={index === 0}
                            className="rounded p-1 text-ink-muted hover:bg-hover disabled:opacity-30"
                            aria-label="Move node earlier"
                          >
                            <ArrowUp className="h-3 w-3 -rotate-90" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveNode(index, 1);
                            }}
                            disabled={index === orderedNodes.length - 1}
                            className="rounded p-1 text-ink-muted hover:bg-hover disabled:opacity-30"
                            aria-label="Move node later"
                          >
                            <ArrowDown className="h-3 w-3 -rotate-90" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveNode(node.id);
                          }}
                          className="rounded p-1 text-ink-muted hover:bg-status-err-soft hover:text-status-err"
                          aria-label="Remove node"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    {index < orderedNodes.length - 1 && (
                      <ArrowRight className={`h-4 w-4 shrink-0 text-ink-muted ${locale === 'ar' ? 'rotate-180' : ''}`} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Node inspector + Execution log */}
          <div className="grid gap-5 lg:grid-cols-2">
            {selectedNode && (
              <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
                <h2 className="text-[13px] font-medium text-ink">Step configuration</h2>
                <div>
                  <label className="mb-1 block text-[11.5px] text-ink-muted">Title</label>
                  <input
                    type="text"
                    value={selectedNode.title}
                    onChange={(e) =>
                      updateActive((wf) => ({
                        ...wf,
                        nodes: wf.nodes.map((n) => (n.id === selectedNode.id ? { ...n, title: e.target.value } : n)),
                      }))
                    }
                    className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink"
                  />
                </div>
                {selectedNode.type === 'prompt' && (
                  <>
                    <div>
                      <label className="mb-1 block text-[11.5px] text-ink-muted">Model</label>
                      <select
                        value={selectedNode.config.modelId || 'gemini-helium'}
                        onChange={(e) =>
                          updateActive((wf) => ({
                            ...wf,
                            nodes: wf.nodes.map((n) =>
                              n.id === selectedNode.id ? { ...n, config: { ...n.config, modelId: e.target.value } } : n
                            ),
                          }))
                        }
                        className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink"
                      >
                        {MODELS.map((m) => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11.5px] text-ink-muted">Prompt template (supports {'{{input}}'}, {'{{prev}}'})</label>
                      <textarea
                        rows={4}
                        value={selectedNode.config.promptTemplate || ''}
                        onChange={(e) =>
                          updateActive((wf) => ({
                            ...wf,
                            nodes: wf.nodes.map((n) =>
                              n.id === selectedNode.id ? { ...n, config: { ...n.config, promptTemplate: e.target.value } } : n
                            ),
                          }))
                        }
                        className="w-full rounded-md border border-line bg-canvas p-2.5 font-mono text-[12px] text-ink"
                      />
                    </div>
                  </>
                )}
                {selectedNode.type === 'agent' && (
                  <div>
                    <label className="mb-1 block text-[11.5px] text-ink-muted">Agent</label>
                    <select
                      value={selectedNode.config.agentId || agents[0]?.id || ''}
                      onChange={(e) =>
                        updateActive((wf) => ({
                          ...wf,
                          nodes: wf.nodes.map((n) =>
                            n.id === selectedNode.id ? { ...n, config: { ...n.config, agentId: e.target.value } } : n
                          ),
                        }))
                      }
                      className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink"
                    >
                      {agents.map((a) => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                {selectedNode.type === 'api' && (
                  <div>
                    <label className="mb-1 block text-[11.5px] text-ink-muted">API connection</label>
                    <select
                      value={selectedNode.config.apiConnectionId || ''}
                      onChange={(e) =>
                        updateActive((wf) => ({
                          ...wf,
                          nodes: wf.nodes.map((n) =>
                            n.id === selectedNode.id ? { ...n, config: { ...n.config, apiConnectionId: e.target.value } } : n
                          ),
                        }))
                      }
                      className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink"
                    >
                      {apiConnections.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                {selectedNode.type === 'condition' && (
                  <div>
                    <label className="mb-1 block text-[11.5px] text-ink-muted">Continue if previous output contains</label>
                    <input
                      type="text"
                      value={selectedNode.config.conditionContains || ''}
                      onChange={(e) =>
                        updateActive((wf) => ({
                          ...wf,
                          nodes: wf.nodes.map((n) =>
                            n.id === selectedNode.id ? { ...n, config: { ...n.config, conditionContains: e.target.value } } : n
                          ),
                        }))
                      }
                      placeholder="keyword..."
                      className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink"
                    />
                  </div>
                )}
                {selectedNode.type === 'approval' && (
                  <div>
                    <label className="mb-1 block text-[11.5px] text-ink-muted">Approval note</label>
                    <input
                      type="text"
                      value={selectedNode.config.approvalNote || ''}
                      onChange={(e) =>
                        updateActive((wf) => ({
                          ...wf,
                          nodes: wf.nodes.map((n) =>
                            n.id === selectedNode.id ? { ...n, config: { ...n.config, approvalNote: e.target.value } } : n
                          ),
                        }))
                      }
                      className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 text-[13px] text-ink"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2.5 rounded-lg border border-line bg-surface p-4">
              <h2 className="text-[13px] font-medium text-ink">Execution trace</h2>
              {logs.length === 0 ? (
                <p className="py-8 text-center text-[12.5px] text-ink-muted">
                  Run the workflow to inspect step outputs and durations.
                </p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {logs.map((log) => (
                    <div key={log.nodeId} className="rounded-md border border-line bg-canvas p-2.5">
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="font-medium text-ink">{log.nodeTitle}</span>
                        <span className="font-mono tabular-nums text-ink-muted">
                          {log.status} {log.durationMs ? `· ${log.durationMs}ms` : ''}
                        </span>
                      </div>
                      {log.output && (
                        <p className="mt-1.5 whitespace-pre-wrap text-[12px] text-ink-secondary line-clamp-5">
                          {log.output}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
