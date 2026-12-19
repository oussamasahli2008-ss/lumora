import React, { useState } from 'react';
import { Loader2, LogOut, ShieldCheck, User } from 'lucide-react';
import type { AccountUser } from '../lib/account';
import { CopyDictionary, Locale } from '../lib/i18n';
import { ViewHeader } from './ViewHeader';
import { BillingPanel } from './BillingPanel';
import { RecoveryPanel } from './RecoveryPanel';

interface AccountViewProps {
  locale: Locale;
  copy: CopyDictionary;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
  user: AccountUser | null;
  csrfToken: string;
  onAuthenticated: (user: AccountUser, csrfToken: string) => void;
  onLogout: () => void;
  onOpenDesign: () => void;
}

export function AccountView({
  locale,
  copy,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
  user,
  csrfToken,
  onAuthenticated,
  onLogout,
  onOpenDesign,
}: AccountViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/auth/${mode === 'login' ? 'login' : 'register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'register' ? { name, email, password } : { email, password }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        user?: AccountUser;
        csrfToken?: string;
        error?: string;
      };
      if (!response.ok || !data.user || !data.csrfToken) {
        throw new Error(data.error || 'Authentication failed. Check your details and try again.');
      }
      onAuthenticated(data.user, data.csrfToken);
      setPassword('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not reach the account service.');
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
      });
      if (!response.ok && response.status !== 401) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Could not log out.');
      }
      onLogout();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not reach the account service.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
      <ViewHeader
        title={copy.nav.account}
        locale={locale}
        copy={copy}
        sidebarCollapsed={sidebarCollapsed}
        onExpandSidebar={onExpandSidebar}
        onOpenMobileMenu={onOpenMobileMenu}
      />
      <div className="flex min-h-0 flex-1 overflow-y-auto px-4 py-8 lg:px-8">
        <div className={`mx-auto w-full ${user ? 'max-w-4xl' : 'max-w-md'}`}>
          {user ? (
            <div className="space-y-5">
            <section className="space-y-5 rounded-xl border border-line bg-surface p-6 surface-shadow">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <User className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-[16px] font-semibold text-ink">{user.name}</h2>
                  <p dir="ltr" className="text-[12px] text-ink-muted">{user.email}</p>
                </div>
              </div>
              <div className="rounded-lg bg-accent-soft p-3 text-[12px] leading-relaxed text-accent">
                Your account is active. Use Save to account and Open latest in Design Studio to sync editable projects.
              </div>
              <div className="grid gap-2">
                <button type="button" onClick={onOpenDesign} className="inline-flex h-9 items-center justify-center rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover">
                  Open Design Studio
                </button>
                <button type="button" onClick={logout} disabled={loading} className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-line px-4 text-[13px] text-ink-secondary hover:bg-hover disabled:opacity-50">
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                  Log out
                </button>
              </div>
              {error && <p className="text-[12px] text-status-err">{error}</p>}
            </section>
            <BillingPanel user={user} csrfToken={csrfToken} />
            <RecoveryPanel user={user} csrfToken={csrfToken} onAuthenticated={onAuthenticated} />
            </div>
          ) : (
            <div className="space-y-5">
            <section className="space-y-5 rounded-xl border border-line bg-surface p-6 surface-shadow">
              <div>
                <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <h2 className="text-[18px] font-semibold text-ink">{mode === 'login' ? 'Welcome back' : 'Create your LUMORA account'}</h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-ink-muted">
                  Sign in to save and reopen editable design projects. You can continue using the local workspace without an account.
                </p>
              </div>
              <div className="flex rounded-lg bg-subtle p-1">
                {(['login', 'register'] as const).map((tab) => (
                  <button key={tab} type="button" onClick={() => { setMode(tab); setError(''); }} className={`h-8 flex-1 rounded-md text-[12px] font-medium ${mode === tab ? 'bg-surface text-ink surface-shadow' : 'text-ink-muted'}`}>
                    {tab === 'login' ? 'Log in' : 'Register'}
                  </button>
                ))}
              </div>
              <form onSubmit={submit} className="space-y-4">
                {mode === 'register' && (
                  <label className="block space-y-1.5">
                    <span className="text-[12px] font-medium text-ink-secondary">Name</span>
                    <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} autoComplete="name" className="h-10 w-full rounded-md border border-line bg-canvas px-3 text-[13px] text-ink focus:border-accent" />
                  </label>
                )}
                <label className="block space-y-1.5">
                  <span className="text-[12px] font-medium text-ink-secondary">Email</span>
                  <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" className="h-10 w-full rounded-md border border-line bg-canvas px-3 text-[13px] text-ink focus:border-accent" />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-[12px] font-medium text-ink-secondary">Password</span>
                  <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={mode === 'register' ? 12 : undefined} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className="h-10 w-full rounded-md border border-line bg-canvas px-3 text-[13px] text-ink focus:border-accent" />
                  {mode === 'register' && <span className="block text-[11px] leading-relaxed text-ink-muted">Use 12–128 characters with lowercase, uppercase, and a number.</span>}
                </label>
                {error && <p className="rounded-md bg-status-err-soft p-3 text-[12px] text-status-err">{error}</p>}
                <button type="submit" disabled={loading} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50">
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {mode === 'login' ? 'Log in' : 'Create account'}
                </button>
              </form>
              <p className="text-[11px] leading-relaxed text-ink-muted">
                Passwords use Argon2id. Sessions use HttpOnly cookies and CSRF protection. The current file-backed store is a local development adapter, not PostgreSQL or encrypted cloud storage.
              </p>
            </section>
            <RecoveryPanel user={user} csrfToken={csrfToken} onAuthenticated={onAuthenticated} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
