import { Trash2 } from 'lucide-react';
import { CopyDictionary, Locale } from '../lib/i18n';
import {
  BudgetConfig,
  PLAN_TIERS,
  UsageRecord,
  aggregateUsage,
  checkBudgetStatus,
} from '../lib/usage';
import { ViewHeader } from './ViewHeader';

interface UsageBillingViewProps {
  records: UsageRecord[];
  onClearRecords: () => void;
  budget: BudgetConfig;
  onChangeBudget: (next: BudgetConfig) => void;
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
}

export function UsageBillingView({
  records,
  onClearRecords,
  budget,
  onChangeBudget,
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
}: UsageBillingViewProps) {
  const agg = aggregateUsage(records);
  const budgetState = checkBudgetStatus(agg.totalCostUsd, budget);
  const maxCategoryCount = Math.max(1, ...agg.byCategory.map((c) => c.count));
  const creditsLeft = Math.max(0, Math.round((budget.creditsAllowance - agg.totalCredits) * 100) / 100);

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <ViewHeader
        title={copy.nav.usage}
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
        actions={
          records.length > 0 ? (
            <button
              type="button"
              onClick={onClearRecords}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-[12.5px] text-ink-secondary hover:bg-status-err-soft hover:text-status-err whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear ledger
            </button>
          ) : null
        }
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          {/* KPI strip */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total requests', value: agg.totalRequests.toLocaleString('en-US'), sub: `${agg.failedCount} failed` },
              { label: 'Estimated tokens', value: (agg.totalInput + agg.totalOutput).toLocaleString('en-US'), sub: `${agg.totalInput.toLocaleString('en-US')} in · ${agg.totalOutput.toLocaleString('en-US')} out` },
              { label: 'Estimated spend', value: `$${agg.totalCostUsd.toFixed(4)}`, sub: `${budgetState.percentUsed}% of $${budget.monthlyLimitUsd} cap` },
              { label: 'Credits remaining', value: creditsLeft.toLocaleString('en-US'), sub: `${agg.totalCredits} used of ${budget.creditsAllowance}` },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-lg border border-line bg-surface p-4">
                <p className="text-[12px] text-ink-muted">{kpi.label}</p>
                <p className="mt-1 font-display text-[22px] font-semibold tabular-nums text-ink">{kpi.value}</p>
                <p className="mt-0.5 text-[11.5px] tabular-nums text-ink-secondary">{kpi.sub}</p>
              </div>
            ))}
          </div>

          <p className="text-[12px] text-ink-muted">
            Spend and token figures are local heuristic estimates for planning and budget checks—not official provider billing invoices.
          </p>

          {/* Budget controls & Category bar chart */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-4 rounded-lg border border-line bg-surface p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[13.5px] font-semibold text-ink">Budget alerts</h2>
                <span
                  className={`font-mono text-[11.5px] font-medium uppercase ${
                    budgetState.status === 'exceeded'
                      ? 'text-status-err'
                      : budgetState.status === 'warn'
                        ? 'text-accent'
                        : 'text-status-ok'
                  }`}
                >
                  {budgetState.status}
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-hover">
                <div
                  className={`h-full transition-all ${
                    budgetState.status === 'exceeded' ? 'bg-status-err' : 'bg-accent'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, budgetState.percentUsed))}%` }}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11.5px] text-ink-muted">Monthly cap (USD)</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={budget.monthlyLimitUsd}
                    onChange={(e) => onChangeBudget({ ...budget, monthlyLimitUsd: Math.max(0, Number(e.target.value) || 0) })}
                    className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 font-mono text-[13px] tabular-nums text-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11.5px] text-ink-muted">Warning threshold (%)</label>
                  <input
                    type="number"
                    min={10}
                    max={100}
                    value={budget.warningThresholdPct}
                    onChange={(e) => onChangeBudget({ ...budget, warningThresholdPct: Math.min(100, Math.max(10, Number(e.target.value) || 80)) })}
                    className="h-9 w-full rounded-md border border-line bg-canvas px-2.5 font-mono text-[13px] tabular-nums text-ink"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-[12.5px] text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={budget.blockOnExceed}
                  onChange={(e) => onChangeBudget({ ...budget, blockOnExceed: e.target.checked })}
                  className="accent-accent"
                />
                Pause new AI requests automatically if estimated spend exceeds the monthly cap
              </label>
            </div>

            <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
              <h2 className="text-[13.5px] font-semibold text-ink">Requests by module</h2>
              {agg.byCategory.length === 0 ? (
                <p className="py-10 text-center text-[12.5px] text-ink-muted">
                  Send a chat, design, benchmark, workflow, or API test to populate usage charts.
                </p>
              ) : (
                <div className="space-y-2.5 pt-1">
                  {agg.byCategory.map((item) => {
                    const pct = Math.round((item.count / maxCategoryCount) * 100);
                    return (
                      <div key={item.category} className="space-y-1">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="font-mono text-ink-secondary">{item.category}</span>
                          <span className="font-mono tabular-nums text-ink">{item.count}</span>
                        </div>
                        <svg viewBox="0 0 100 4" className="h-2 w-full overflow-hidden rounded-full bg-hover" preserveAspectRatio="none">
                          <rect x="0" y="0" width={pct} height="4" className="fill-accent" />
                        </svg>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Model breakdown table */}
          {agg.byModel.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-[13.5px] font-semibold text-ink">Model breakdown</h2>
              <div className="overflow-x-auto rounded-lg border border-line bg-surface">
                <table className="w-full text-start text-[12.5px]">
                  <thead>
                    <tr className="border-b border-line text-ink-muted">
                      <th className="px-3.5 py-2.5 text-start font-medium">Model</th>
                      <th className="px-3.5 py-2.5 text-end font-medium">Requests</th>
                      <th className="px-3.5 py-2.5 text-end font-medium">Tokens (est.)</th>
                      <th className="px-3.5 py-2.5 text-end font-medium">Avg latency</th>
                      <th className="px-3.5 py-2.5 text-end font-medium">Est. cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {agg.byModel.map((row) => (
                      <tr key={row.modelId}>
                        <td className="px-3.5 py-2.5 font-mono text-ink">{row.modelId}</td>
                        <td className="px-3.5 py-2.5 text-end font-mono tabular-nums text-ink-secondary">{row.requests}</td>
                        <td className="px-3.5 py-2.5 text-end font-mono tabular-nums text-ink-secondary">
                          {(row.inputTokens + row.outputTokens).toLocaleString('en-US')}
                        </td>
                        <td className="px-3.5 py-2.5 text-end font-mono tabular-nums text-ink-secondary">{row.avgMs}ms</td>
                        <td className="px-3.5 py-2.5 text-end font-mono tabular-nums text-ink">${row.costUsd.toFixed(5)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Plan tiers foundation */}
          <section className="space-y-3">
            <h2 className="text-[13.5px] font-semibold text-ink">Workspace plan tiers</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {PLAN_TIERS.map((tier) => {
                const active = budget.planId === tier.id;
                return (
                  <div
                    key={tier.id}
                    className={`flex flex-col justify-between gap-3 rounded-lg border p-4 ${
                      active ? 'border-accent bg-accent-soft/40' : 'border-line bg-surface'
                    }`}
                  >
                    <div className="space-y-1">
                      <p className="text-[14px] font-semibold text-ink">{tier.name}</p>
                      <p className="font-display text-[18px] font-semibold tabular-nums text-ink">{tier.monthlyPrice}</p>
                      <p className="text-[12px] text-ink-muted">{tier.audience}</p>
                      <p className="pt-1 text-[12px] leading-relaxed text-ink-secondary">{tier.limits}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onChangeBudget({ ...budget, planId: tier.id, creditsAllowance: tier.credits })}
                      className={`h-8 rounded-md text-[12px] font-medium whitespace-nowrap ${
                        active ? 'bg-accent text-accent-ink' : 'border border-line bg-canvas text-ink hover:bg-hover'
                      }`}
                    >
                      {active ? 'Current profile' : 'Preview plan'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
