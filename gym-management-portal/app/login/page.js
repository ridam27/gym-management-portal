'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, ShieldAlert, Loader2 } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/auth/browser';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reason = searchParams.get('reason');
  const redirectTo = searchParams.get('redirectTo') || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(
    reason === 'session_expired'
      ? 'Your session expired or your admin account is inactive. Please sign in again.'
      : ''
  );

  async function handleSubmit(e) {
    e.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInError) {
        setError('Invalid email or password.');
        setLoading(false);
        return;
      }

      const verifyRes = await fetch('/api/auth/session-log', { method: 'POST' });
      const verifyBody = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok) {
        setError(verifyBody.error || 'Access denied for this account.');
        setLoading(false);
        return;
      }

      const safeDestination =
        redirectTo.startsWith('/') && !redirectTo.startsWith('//') ? redirectTo : '/';
      router.replace(safeDestination);
      router.refresh();
    } catch {
      setError('Unable to sign in right now. Check your connection and try again.');
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md border border-borderdark bg-charcoal p-8 shadow-2xl">
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center bg-accent text-white">
          <Lock className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
            Ironforge Athletics
          </p>
          <h1 className="text-xl font-bold tracking-tight text-white">
            Administrator Sign In
          </h1>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 border border-rose-500/40 bg-rose-950/40 px-3.5 py-3 text-sm text-rose-200"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Admin Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@ironforge.fit"
            className="w-full border border-borderdark bg-obsidian px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
            className="w-full border border-borderdark bg-obsidian px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-accent focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 bg-accent px-4 py-2.5 text-sm font-semibold uppercase tracking-wider text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {loading ? 'Verifying Access...' : 'Sign In'}
        </button>
      </form>

      <p className="mt-6 border-t border-borderdark pt-4 text-xs text-zinc-500">
        Private staff portal. Accounts are provisioned exclusively by a Super Administrator.
      </p>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-obsidian px-4 py-12">
      <Suspense fallback={<div className="text-sm text-zinc-400">Loading sign-in...</div>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
