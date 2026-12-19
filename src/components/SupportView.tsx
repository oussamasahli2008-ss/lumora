import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { HelpCircle, Loader2, MessageSquare, Plus, Search, Send } from 'lucide-react';
import type { AccountUser } from '../lib/account';
import {
  HELP_ARTICLES,
  SupportCategory,
  SupportPriority,
  SupportTicket,
  SUPPORT_CATEGORIES,
  SUPPORT_PRIORITIES,
} from '../lib/support';
import { CreativeLayout, CreativeViewProps, fieldClass, primaryButtonClass, secondaryButtonClass } from './creativeShared';

interface SupportViewProps extends CreativeViewProps {
  user: AccountUser | null;
  csrfToken: string;
  onOpenAccount: () => void;
}

type TicketWithUser = SupportTicket & { user?: { id: string; name: string; email: string } | null };
type SupportTab = 'help' | 'tickets' | 'new';

async function responseJson(response: Response): Promise<any> {
  return response.json().catch(() => ({}));
}

export function SupportView({ user, csrfToken, onOpenAccount, ...props }: SupportViewProps) {
  const [tab, setTab] = useState<SupportTab>('help');
  const [articles, setArticles] = useState(HELP_ARTICLES);
  const [query, setQuery] = useState('');
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [tickets, setTickets] = useState<TicketWithUser[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportCategory>('design');
  const [priority, setPriority] = useState<SupportPriority>('normal');
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState('');

  useEffect(() => {
    let active = true;
    void fetch('/api/support/articles').then(async (response) => {
      const data = await responseJson(response) as { articles?: typeof HELP_ARTICLES; error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not load help articles.');
      if (active && data.articles) setArticles(data.articles);
    }).catch((caught) => {
      if (active) setError(caught instanceof Error ? caught.message : 'Could not load help articles.');
    });
    return () => {
      active = false;
    };
  }, []);

  const loadTickets = useCallback(async () => {
    if (!user) {
      setTickets([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/support/tickets');
      const data = await responseJson(response) as { tickets?: TicketWithUser[]; error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not load support tickets.');
      setTickets(data.tickets || []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load support tickets.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (tab === 'tickets' || tab === 'new') void loadTickets();
  }, [tab, loadTickets]);

  const filteredArticles = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return articles;
    return articles.filter((article) => `${article.title} ${article.category} ${article.body}`.toLowerCase().includes(needle));
  }, [articles, query]);
  const selectedTicket = tickets.find((ticket) => ticket.id === selectedTicketId) || null;

  const createTicket = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || submitting) return;
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({ subject, category, priority, message }),
      });
      const data = await responseJson(response) as { ticket?: SupportTicket; error?: string };
      if (!response.ok || !data.ticket) throw new Error(data.error || 'Could not create the ticket.');
      setSubject('');
      setMessage('');
      setNotice('Support ticket created. You can follow replies in My tickets.');
      setTab('tickets');
      setSelectedTicketId(data.ticket.id);
      await loadTickets();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create the ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const sendReply = async () => {
    if (!selectedTicket || !reply.trim() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(`/api/support/tickets/${selectedTicket.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({ message: reply }),
      });
      const data = await responseJson(response) as { ticket?: TicketWithUser; error?: string };
      if (!response.ok || !data.ticket) throw new Error(data.error || 'Could not send the reply.');
      setTickets((current) => current.map((ticket) => ticket.id === data.ticket?.id ? data.ticket! : ticket));
      setReply('');
      setNotice('Reply sent.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not send the reply.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CreativeLayout
      {...props}
      title="Help & support"
      actions={user ? <button type="button" onClick={() => setTab('new')} className={primaryButtonClass}><Plus className="h-3.5 w-3.5" />New ticket</button> : undefined}
    >
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
        <div className="flex shrink-0 gap-1 border-b border-line bg-surface p-2">
          {([['help', 'Help center'], ['tickets', 'My tickets'], ['new', 'Contact support']] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => { setTab(id); setError(''); }} className={`h-8 rounded-md px-3 text-[12px] font-medium ${tab === id ? 'bg-accent-soft text-accent' : 'text-ink-secondary hover:bg-hover'}`}>{label}</button>
          ))}
        </div>
        <main className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-8">
          <div className="mx-auto max-w-5xl space-y-5">
            {error && <div className="rounded-lg border border-status-err/30 bg-status-err-soft p-3 text-[12px] text-status-err">{error}</div>}
            {notice && <div className="rounded-lg border border-line bg-accent-soft p-3 text-[12px] text-accent">{notice}</div>}

            {tab === 'help' && (
              <>
                <div className="rounded-xl border border-line bg-surface p-5">
                  <HelpCircle className="h-6 w-6 text-accent" />
                  <h2 className="mt-2 text-[17px] font-semibold text-ink">How can we help?</h2>
                  <p className="mt-1 text-[12px] text-ink-muted">Search approved product documentation or contact support with your account.</p>
                  <div className="relative mt-4"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search guides and troubleshooting" className={`${fieldClass} ps-9`} /></div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {filteredArticles.map((article) => (
                    <article key={article.id} className="rounded-xl border border-line bg-surface p-4">
                      <button type="button" onClick={() => setSelectedArticleId(selectedArticleId === article.id ? null : article.id)} className="w-full text-start">
                        <span className="text-[10.5px] font-medium uppercase text-accent">{article.category}</span>
                        <h3 className="mt-1 text-[13.5px] font-semibold text-ink">{article.title}</h3>
                      </button>
                      {selectedArticleId === article.id && <p className="mt-3 whitespace-pre-wrap border-t border-line pt-3 text-[12px] leading-6 text-ink-secondary">{article.body}</p>}
                    </article>
                  ))}
                  {filteredArticles.length === 0 && <div className="rounded-xl border border-dashed border-line p-10 text-center text-[13px] text-ink-muted md:col-span-2">No articles match your search.</div>}
                </div>
              </>
            )}

            {tab === 'tickets' && (
              <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
                <section className="rounded-xl border border-line bg-surface p-3">
                  <div className="flex items-center justify-between px-1 pb-3"><h2 className="text-[13px] font-semibold text-ink">My tickets</h2>{loading && <Loader2 className="h-4 w-4 animate-spin text-ink-muted" />}</div>
                  {!user ? <div className="p-3 text-[12px] leading-relaxed text-ink-muted"><p>Sign in to create and follow support tickets.</p><button type="button" onClick={onOpenAccount} className="mt-3 text-accent hover:underline">Open account</button></div> : tickets.length === 0 && !loading ? <p className="p-3 text-[12px] text-ink-muted">No tickets yet.</p> : (
                    <div className="space-y-2">{tickets.map((ticket) => <button key={ticket.id} type="button" onClick={() => setSelectedTicketId(ticket.id)} className={`w-full rounded-lg border p-3 text-start ${selectedTicketId === ticket.id ? 'border-accent bg-accent-soft' : 'border-line hover:bg-hover'}`}><p className="truncate text-[12px] font-medium text-ink">{ticket.subject}</p><div className="mt-2 flex items-center justify-between text-[10.5px] text-ink-muted"><span className="capitalize">{ticket.status}</span><span>{new Date(ticket.updatedAt).toLocaleDateString()}</span></div></button>)}</div>
                  )}
                </section>
                <section className="rounded-xl border border-line bg-surface p-5">
                  {selectedTicket ? <><div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-4"><div><span className="text-[10.5px] uppercase text-accent">{selectedTicket.category} · {selectedTicket.priority} priority</span><h2 className="mt-1 text-[16px] font-semibold text-ink">{selectedTicket.subject}</h2></div><span className="rounded-full bg-subtle px-2.5 py-1 text-[11px] capitalize text-ink-secondary">{selectedTicket.status}</span></div><div className="max-h-96 space-y-3 overflow-y-auto py-4">{selectedTicket.messages.map((item) => <div key={item.id} className={`max-w-[85%] rounded-lg p-3 text-[12px] leading-relaxed ${item.authorRole === 'admin' ? 'ms-auto bg-accent-soft text-accent' : 'bg-subtle text-ink-secondary'}`}><p className="mb-1 text-[10px] font-medium uppercase opacity-70">{item.authorRole === 'admin' ? 'LUMORA support' : 'You'}</p><p className="whitespace-pre-wrap">{item.body}</p></div>)}</div><div className="border-t border-line pt-4"><textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={3} placeholder="Write a reply…" className={`${fieldClass} h-auto py-2`} /><button type="button" onClick={() => void sendReply()} disabled={!reply.trim() || submitting} className={`${primaryButtonClass} mt-2`}>{submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}Send reply</button></div></> : <div className="py-16 text-center"><MessageSquare className="mx-auto h-7 w-7 text-ink-muted" /><p className="mt-3 text-[13px] text-ink-muted">Select a ticket to read its conversation.</p></div>}
                </section>
              </div>
            )}

            {tab === 'new' && (
              <section className="mx-auto max-w-2xl rounded-xl border border-line bg-surface p-5">
                <h2 className="text-[17px] font-semibold text-ink">Contact LUMORA support</h2>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">Describe the problem and include steps to reproduce it. Do not include passwords, API keys, or private document contents.</p>
                {!user ? <div className="mt-5 rounded-lg bg-subtle p-4 text-[12px] text-ink-secondary">You need an account to submit a ticket. <button type="button" onClick={onOpenAccount} className="text-accent hover:underline">Sign in or register</button></div> : <form onSubmit={createTicket} className="mt-5 space-y-4">
                  <label className="block space-y-1.5"><span className="text-[12px] font-medium text-ink-secondary">Subject</span><input required minLength={3} maxLength={160} value={subject} onChange={(event) => setSubject(event.target.value)} className={fieldClass} placeholder="Short summary of the issue" /></label>
                  <div className="grid gap-3 sm:grid-cols-2"><label className="block space-y-1.5"><span className="text-[12px] text-ink-secondary">Category</span><select value={category} onChange={(event) => setCategory(event.target.value as SupportCategory)} className={fieldClass}>{SUPPORT_CATEGORIES.map((value) => <option key={value} value={value}>{value}</option>)}</select></label><label className="block space-y-1.5"><span className="text-[12px] text-ink-secondary">Priority</span><select value={priority} onChange={(event) => setPriority(event.target.value as SupportPriority)} className={fieldClass}>{SUPPORT_PRIORITIES.map((value) => <option key={value} value={value}>{value}</option>)}</select></label></div>
                  <label className="block space-y-1.5"><span className="text-[12px] font-medium text-ink-secondary">How can we help?</span><textarea required minLength={10} maxLength={5000} rows={7} value={message} onChange={(event) => setMessage(event.target.value)} className={`${fieldClass} h-auto py-2`} placeholder="Expected behavior, actual behavior, and reproduction steps…" /></label>
                  <button type="submit" disabled={submitting} className={primaryButtonClass}>{submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}Submit ticket</button>
                </form>}
              </section>
            )}
          </div>
        </main>
      </div>
    </CreativeLayout>
  );
}
