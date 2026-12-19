import React, { useEffect, useRef, useState } from 'react';
import { KeyRound, Loader2, Mail, ShieldCheck } from 'lucide-react';
import type { AccountUser } from '../lib/account';
import { fieldClass, secondaryButtonClass } from './creativeShared';

interface RecoveryPanelProps {
  user: AccountUser | null;
  csrfToken: string;
  onAuthenticated: (user: AccountUser, csrfToken: string) => void;
}

type RecoveryMode = 'closed' | 'forgot' | 'reset' | 'verify';

export function RecoveryPanel({ user, csrfToken, onAuthenticated }: RecoveryPanelProps) {
  const initialParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const resetToken = initialParams.get('reset') || '';
  const verificationToken = initialParams.get('verification') || '';
  const [mode, setMode] = useState<RecoveryMode>(resetToken ? 'reset' : verificationToken ? 'verify' : 'closed');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [devUrl, setDevUrl] = useState('');
  const verificationStarted = useRef(false);

  const clearLink = () => {
    if (typeof window !== 'undefined') window.history.replaceState({}, '', window.location.pathname);
  };

  const refreshAccount = async () => {
    const response = await fetch('/api/auth/me');
    const data = (await response.json().catch(() => ({}))) as { user?: AccountUser; csrfToken?: string };
    if (response.ok && data.user && data.csrfToken) onAuthenticated(data.user, data.csrfToken);
  };

  useEffect(() => {
    if (!verificationToken || verificationStarted.current) return;
    verificationStarted.current = true;
    setLoading(true);
    setError('');
    void fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: verificationToken }),
    }).then(async (response) => {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error || 'This verification link is invalid or expired.');
      setMessage('Your email address is verified.');
      clearLink();
      await refreshAccount();
    }).catch((caught) => setError(caught instanceof Error ? caught.message : 'Could not verify your email.')).finally(() => setLoading(false));
  }, [verificationToken]);

  const requestRecovery = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');
    setMessage('');
    setDevUrl('');
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json().catch(() => ({}))) as { delivery?: string; devUrl?: string; error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not request a recovery link.');
      setMessage(data.delivery === 'sent'
        ? 'If the account exists, recovery instructions have been sent through the configured delivery provider.'
        : data.delivery === 'development'
          ? 'Development recovery instructions are ready. Use the development link below.'
          : 'If the account exists, recovery requires a configured email delivery provider. No recovery link was returned by this request.');
      if (data.devUrl) setDevUrl(data.devUrl);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not request a recovery link.');
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading || !resetToken) return;
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, password }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not reset the password.');
      setPassword('');
      setMessage('Password updated. Previous sessions were signed out; you can now log in with the new password.');
      clearLink();
      setMode('closed');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not reset the password.');
    } finally {
      setLoading(false);
    }
  };

  const requestVerification = async () => {
    if (!user || loading) return;
    setLoading(true);
    setError('');
    setMessage('');
    setDevUrl('');
    try {
      const response = await fetch('/api/auth/email/verification', {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
      });
      const data = (await response.json().catch(() => ({}))) as { delivery?: string; devUrl?: string; error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not request verification.');
      setMessage(data.delivery === 'sent'
        ? 'Verification instructions were sent through the configured delivery provider.'
        : data.delivery === 'development'
          ? 'Development verification instructions are ready. Use the development link below.'
          : 'Verification email delivery is not configured on the server. No verification link was returned by this request.');
      if (data.devUrl) setDevUrl(data.devUrl);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not request verification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="space-y-4 rounded-xl border border-line bg-surface p-5" aria-label="Account recovery">
      <div className="flex items-center gap-2">
        {mode === 'reset' ? <KeyRound className="h-4 w-4 text-accent" /> : mode === 'verify' || user ? <ShieldCheck className="h-4 w-4 text-accent" /> : <Mail className="h-4 w-4 text-accent" />}
        <h2 className="text-[13px] font-semibold text-ink">{mode === 'reset' ? 'Choose a new password' : mode === 'verify' ? 'Verify your email' : user ? 'Email verification' : 'Account recovery'}</h2>
      </div>

      {mode === 'closed' && !user && <button type="button" onClick={() => { setMode('forgot'); setError(''); setMessage(''); }} className="text-[12px] text-accent hover:underline">Forgot your password?</button>}
      {mode === 'closed' && user && !user.emailVerified && <button type="button" onClick={() => void requestVerification()} disabled={loading} className={secondaryButtonClass}>{loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}Send verification email</button>}
      {mode === 'closed' && user?.emailVerified && <p className="text-[11.5px] text-status-ok">Your email address is verified.</p>}

      {mode === 'forgot' && (
        <form onSubmit={requestRecovery} className="space-y-3">
          <p className="text-[11.5px] leading-relaxed text-ink-muted">Enter your account email. Recovery links are single-use and expire after one hour.</p>
          <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className={fieldClass} />
          <div className="flex gap-2"><button type="submit" disabled={loading} className={secondaryButtonClass}>{loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}Send recovery link</button><button type="button" onClick={() => setMode('closed')} className={secondaryButtonClass}>Cancel</button></div>
        </form>
      )}

      {mode === 'reset' && (
        <form onSubmit={resetPassword} className="space-y-3">
          <p className="text-[11.5px] leading-relaxed text-ink-muted">Use 12–128 characters with lowercase, uppercase, and a number. All existing sessions will be signed out.</p>
          <input type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="New password" className={fieldClass} />
          <button type="submit" disabled={loading} className={secondaryButtonClass}>{loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}Update password</button>
        </form>
      )}

      {mode === 'verify' && !verificationToken && <p className="text-[11.5px] text-ink-muted">Open the verification link sent to your email, or request a new one from this panel.</p>}
      {loading && <p className="inline-flex items-center gap-2 text-[11.5px] text-ink-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" />Working…</p>}
      {error && <p className="rounded-md bg-status-err-soft p-3 text-[11.5px] text-status-err">{error}</p>}
      {message && <p className="rounded-md bg-accent-soft p-3 text-[11.5px] leading-relaxed text-accent">{message}</p>}
      {devUrl && <a href={devUrl} className="block break-all text-[11.5px] text-accent hover:underline">Open the development recovery link (development mode only)</a>}
    </section>
  );
}
