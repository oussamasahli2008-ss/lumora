import { useState } from 'react';
import { Download, EyeOff, Play, Star } from 'lucide-react';
import { MODELS } from '../lib/models';
import { estimateTextTokens } from '../lib/providers';
import { CopyDictionary, Locale } from '../lib/i18n';
import { ViewHeader } from './ViewHeader';

interface BenchmarkResult {
  modelId: string;
  modelName: string;
  output: string;
  durationMs: number;
  inputTokensEst: number;
  outputTokensEst: number;
  ok: boolean;
  error?: string;
  humanRating: number;
}

interface BenchmarkViewProps {
  onRecordUsage: (entry: {
    category: 'benchmark';
    modelId: string;
    inputText: string;
    outputText: string;
    durationMs: number;
    ok: boolean;
    error?: string;
  }) => void;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

const BENCHMARK_PRESETS = [
  {
    label: 'Reasoning & Trade-offs',
    prompt: 'Compare optimistic locking vs pessimistic locking for a high-concurrency ticket checkout service. Include a compact decision table.',
  },
  {
    label: 'TypeScript Coding',
    prompt: 'Write a concise, type-safe TypeScript retry helper with exponential backoff, AbortSignal support, and max retries.',
  },
  {
    label: 'Bilingual Localization',
    prompt: 'Translate the following UI error into natural commercial Arabic and French: "Your export is ready, but two oversized attachments were skipped."',
  },
];

export function BenchmarkView({
  onRecordUsage,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: BenchmarkViewProps) {
  const [prompt, setPrompt] = useState(BENCHMARK_PRESETS[0].prompt);
  const [selectedModels, setSelectedModels] = useState<string[]>([
    'gemini-helium',
    'gemini-4-hydrogen',
    'gemini-3.5-flash-lite',
  ]);
  const [blindMode, setBlindMode] = useState(false);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<BenchmarkResult[]>([]);

  const toggleModel = (id: string) => {
    setSelectedModels((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const runComparison = async () => {
    if (!prompt.trim() || selectedModels.length === 0) return;
    setRunning(true);
    setResults([]);

    const runPromises = selectedModels.map(async (modelId): Promise<BenchmarkResult> => {
      const spec = MODELS.find((m) => m.id === modelId);
      const started = Date.now();
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            modelId,
            thinkingLevel: spec?.defaultThinkingLevel ?? 'medium',
            messages: [{ role: 'user', content: prompt.trim() }],
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          const durationMs = Date.now() - started;
          onRecordUsage({
            category: 'benchmark',
            modelId,
            inputText: prompt,
            outputText: '',
            durationMs,
            ok: false,
            error: data.error || `HTTP ${res.status}`,
          });
          return {
            modelId,
            modelName: spec?.name || modelId,
            output: '',
            durationMs,
            inputTokensEst: estimateTextTokens(prompt),
            outputTokensEst: 0,
            ok: false,
            error: data.error || `HTTP ${res.status}`,
            humanRating: 0,
          };
        }
        const reader = res.body?.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let output = '';
        let errText: string | undefined;
        while (reader) {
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
              if (evt.type === 'error' && evt.error) errText = evt.error;
            } catch {
              // skip
            }
          }
        }
        const durationMs = Date.now() - started;
        onRecordUsage({
          category: 'benchmark',
          modelId,
          inputText: prompt,
          outputText: output,
          durationMs,
          ok: !errText,
          error: errText,
        });
        return {
          modelId,
          modelName: spec?.name || modelId,
          output,
          durationMs,
          inputTokensEst: estimateTextTokens(prompt),
          outputTokensEst: estimateTextTokens(output),
          ok: !errText,
          error: errText,
          humanRating: 0,
        };
      } catch {
        const durationMs = Date.now() - started;
        return {
          modelId,
          modelName: spec?.name || modelId,
          output: '',
          durationMs,
          inputTokensEst: estimateTextTokens(prompt),
          outputTokensEst: 0,
          ok: false,
          error: 'Network error.',
          humanRating: 0,
        };
      }
    });

    const settled = await Promise.all(runPromises);
    setResults(settled);
    setRunning(false);
  };

  const setRating = (modelId: string, rating: number) => {
    setResults((prev) =>
      prev.map((r) => (r.modelId === modelId ? { ...r, humanRating: rating } : r))
    );
  };

  const exportResults = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        prompt,
        note: 'Latency is measured client-side round trip. Token counts are estimated heuristically.',
        results,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `benchmark-results-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-canvas">
      <ViewHeader
        title="Benchmark & Comparison Lab"
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
        actions={
          results.length > 0 ? (
            <button
              type="button"
              onClick={exportResults}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[12.5px] font-medium text-ink hover:bg-hover whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>
          ) : null
        }
      />

      <div className="flex-1 overflow-y-auto px-4 py-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-[1160px] space-y-6">
          <p className="max-w-[70ch] text-[14px] text-ink-secondary">
            Send the same task to multiple models simultaneously. Measured round-trip latency and estimated token counts are recorded live—no fabricated scores.
          </p>

          <div className="flex flex-wrap gap-1.5">
            {BENCHMARK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setPrompt(preset.prompt)}
                className="rounded-md border border-line bg-surface px-2.5 py-1 text-[12px] text-ink-secondary hover:bg-hover hover:text-ink"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <textarea
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            aria-label="Benchmark prompt"
            className="w-full rounded-xl border border-line bg-surface p-4 text-[14px] leading-[1.6] text-ink"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {MODELS.map((m) => {
                const active = selectedModels.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleModel(m.id)}
                    className={`rounded-md border px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap ${
                      active
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-line bg-surface text-ink-secondary hover:bg-hover'
                    }`}
                  >
                    {m.name}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBlindMode((prev) => !prev)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium whitespace-nowrap ${
                  blindMode
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-surface text-ink-secondary hover:bg-hover'
                }`}
              >
                <EyeOff className="h-3.5 w-3.5" />
                <span>Blind review</span>
              </button>
              <button
                type="button"
                disabled={running || !prompt.trim() || selectedModels.length === 0}
                onClick={runComparison}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{running ? 'Running…' : 'Run comparison'}</span>
              </button>
            </div>
          </div>

          {results.length > 0 && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {results.map((r, idx) => (
                <div
                  key={r.modelId}
                  className="flex flex-col rounded-xl border border-line bg-surface p-4"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                    <div className="min-w-0">
                      <div className="truncate font-display text-[14px] font-semibold text-ink">
                        {blindMode ? `Candidate ${String.fromCharCode(65 + idx)}` : r.modelName}
                      </div>
                      <div className="font-mono text-[11.5px] text-ink-muted tabular-nums">
                        {r.durationMs} ms · ~{r.outputTokensEst} out tok
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(r.modelId, star)}
                          aria-label={`Rate ${star} out of 5`}
                          className="p-0.5 text-ink-muted hover:text-status-warn"
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              r.humanRating >= star ? 'fill-status-warn text-status-warn' : ''
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  {r.error ? (
                    <p className="mt-3 text-[13px] text-status-err">{r.error}</p>
                  ) : (
                    <pre className="mt-3 max-h-[380px] flex-1 overflow-auto whitespace-pre-wrap font-sans text-[13px] leading-[1.6] text-ink">
                      {r.output || 'No output text returned.'}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
