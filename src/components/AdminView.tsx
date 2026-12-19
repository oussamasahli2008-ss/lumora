import { useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import type { AccountRole, AccountUser } from '../lib/account';
import { SupportStatus, SupportTicket, SUPPORT_STATUSES } from '../lib/support';
import { CreativeLayout, CreativeViewProps, secondaryButtonClass } from './creativeShared';

interface AdminOverview {
  stats: { users: number; projects: number; activeSessions: number };
  users: Array<{ id: string; name: string; email: string; role: AccountRole; createdAt: number }>;
  projects: Array<{ id: string; name: string; userId: string; updatedAt: number }>;
}

type TicketWithUser = SupportTicket & { user?: { id: string; name: string; email: string } | null };

interface AdminViewProps extends CreativeViewProps {
  user: AccountUser | null;
  csrfToken: string;
}

export function AdminView({ user, csrfToken, ...props }: AdminViewProps) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [tickets, setTickets] = useState<TicketWithUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = async () => {
    if (user?.role !== 'admin') {
      setOverview(null);
      setTickets([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [overviewResponse, ticketsResponse] = await Promise.all([
        fetch('/api/admin/overview'),
        fetch('/api/support/admin/tickets'),
      ]);
      const overviewData = (await overviewResponse.json().catch(() => ({}))) as Partial<AdminOverview> & { error?: string };
      const ticketData = (await ticketsResponse.json().catch(() => ({}))) as { tickets?: TicketWithUser[]; error?: string };
      if (!overviewResponse.ok || !overviewData.stats || !overviewData.users || !overviewData.projects) throw new Error(overviewData.error || 'Could not load administrator data.');
      if (!ticketsResponse.ok) throw new Error(ticketData.error || 'Could not load support tickets.');
      setOverview(overviewData as AdminOverview);
      setTickets(ticketData.tickets || []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load administrator data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [user?.id, user?.role]);

  const updateTicket = async (id: string, status: SupportStatus) => {
    setUpdatingId(id);
    setError('');
    try {
      const response = await fetch(`/api/support/admin/tickets/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({ status }),
      });
      const data = (await response.json().catch(() => ({}))) as { ticket?: TicketWithUser; error?: string };
      if (!response.ok || !data.ticket) throw new Error(data.error || 'Could not update the ticket.');
      setTickets((current) => current.map((ticket) => ticket.id === id ? data.ticket! : ticket));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update the ticket.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <CreativeLayout
      {...props}
      title={props.copy.nav.admin}
      actions={<button type="button" onClick={load} disabled={loading || user?.role !== 'admin'} className={secondaryButtonClass}><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh</button>}
    >
      <main className="min-w-0 flex-1 overflow-y-auto bg-subtle p-4 lg:p-8">
        <div className="mx-auto max-w-6xl space-y-5">
          {user?.role !== 'admin' && <div className="rounded-xl border border-status-err/30 bg-status-err-soft p-5 text-[13px] text-status-err">Administrator access is required.</div>}
          {error && <div className="rounded-xl border border-status-err/30 bg-status-err-soft p-5 text-[13px] text-status-err">{error}</div>}
          {overview && user?.role === 'admin' && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                {([['Users', overview.stats.users], ['Projects', overview.stats.projects], ['Active sessions', overview.stats.activeSessions]] as const).map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-line bg-surface p-5"><p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">{label}</p><p className="mt-2 text-3xl font-semibold text-ink">{value}</p></div>
                ))}
              </div>
              <section className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="flex items-center gap-2 border-b border-line p-4"><ShieldCheck className="h-4 w-4 text-accent" /><h2 className="text-[13px] font-medium text-ink">Users</h2></div>
                <div className="overflow-x-auto">
                  <table className="w-full text-start text-[12px]">
                    <thead className="bg-subtle text-ink-muted"><tr><th className="px-4 py-2 text-start font-medium">Name</th><th className="px-4 py-2 text-start font-medium">Email</th><th className="px-4 py-2 text-start font-medium">Role</th><th className="px-4 py-2 text-start font-medium">Created</th></tr></thead>
                    <tbody className="divide-y divide-line">{overview.users.map((account) => <tr key={account.id}><td className="px-4 py-3 text-ink">{account.name}</td><td dir="ltr" className="px-4 py-3 text-ink-secondary">{account.email}</td><td className="px-4 py-3 text-ink-secondary">{account.role}</td><td className="px-4 py-3 text-ink-muted">{new Date(account.createdAt).toLocaleDateString()}</td></tr>)}</tbody>
                  </table>
                </div>
              </section>
              <section className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="border-b border-line p-4"><h2 className="text-[13px] font-medium text-ink">Projects</h2></div>
                <div className="overflow-x-auto">
                  <table className="w-full text-start text-[12px]">
                    <thead className="bg-subtle text-ink-muted"><tr><th className="px-4 py-2 text-start font-medium">Project</th><th className="px-4 py-2 text-start font-medium">Owner ID</th><th className="px-4 py-2 text-start font-medium">Updated</th></tr></thead>
                    <tbody className="divide-y divide-line">{overview.projects.map((project) => <tr key={project.id}><td className="px-4 py-3 text-ink">{project.name}</td><td className="px-4 py-3 font-mono text-[10px] text-ink-muted">{project.userId}</td><td className="px-4 py-3 text-ink-muted">{new Date(project.updatedAt).toLocaleString()}</td></tr>)}</tbody>
                  </table>
                </div>
              </section>
              <section className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="flex items-center justify-between border-b border-line p-4"><div><h2 className="text-[13px] font-medium text-ink">Support tickets</h2><p className="mt-1 text-[11px] text-ink-muted">Review customer requests and update their workflow state.</p></div><span className="rounded-full bg-subtle px-2.5 py-1 text-[11px] text-ink-muted">{tickets.length} total</span></div>
                {tickets.length === 0 ? <p className="p-6 text-center text-[12px] text-ink-muted">No support tickets have been submitted.</p> : <div className="overflow-x-auto"><table className="w-full text-start text-[12px]"><thead className="bg-subtle text-ink-muted"><tr><th className="px-4 py-2 text-start font-medium">Ticket</th><th className="px-4 py-2 text-start font-medium">Customer</th><th className="px-4 py-2 text-start font-medium">Priority</th><th className="px-4 py-2 text-start font-medium">Status</th></tr></thead><tbody className="divide-y divide-line">{tickets.map((ticket) => <tr key={ticket.id}><td className="max-w-64 px-4 py-3"><p className="truncate font-medium text-ink" title={ticket.subject}>{ticket.subject}</p><p className="mt-1 text-[10.5px] capitalize text-ink-muted">{ticket.category} · {ticket.messages.length} message(s)</p></td><td className="px-4 py-3 text-ink-secondary"><p>{ticket.user?.name || 'Unknown user'}</p><p dir="ltr" className="mt-1 text-[10.5px] text-ink-muted">{ticket.user?.email}</p></td><td className="px-4 py-3 capitalize text-ink-secondary">{ticket.priority}</td><td className="px-4 py-3"><select aria-label={`Status for ${ticket.subject}`} value={ticket.status} disabled={updatingId === ticket.id} onChange={(event) => void updateTicket(ticket.id, event.target.value as SupportStatus)} className="h-8 rounded-md border border-line bg-canvas px-2 text-[11px] text-ink">{SUPPORT_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}</select></td></tr>)}</tbody></table></div>}
              </section>
            </>
          )}
          {!overview && !error && !loading && user?.role === 'admin' && <div className="rounded-xl border border-dashed border-line p-10 text-center text-[13px] text-ink-muted">Loading administrator overview…</div>}
        </div>
      </main>
    </CreativeLayout>
  );
}
