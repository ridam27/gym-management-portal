'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserPlus, Play, Loader2, ShieldCheck } from 'lucide-react';
import { parseJsonSafe } from '@/lib/fetch-json';

function formatLogDetails(details) {
  if (!details || typeof details !== 'object') return '—';
  const entries = Object.entries(details);
  if (entries.length === 0) return '—';
  return entries
    .map(([key, value]) => {
      const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
      return `${label}: ${value}`;
    })
    .join(' • ');
}

export default function SettingsManager({
  currentAdmin,
  initialAdmins,
  systemLogs,
  systemConfig,
}) {
  const router = useRouter();
  const isSuperAdmin = currentAdmin.role === 'super_admin';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('admin');
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);
  const [togglingAdminId, setTogglingAdminId] = useState(null);
  const [runningJob, setRunningJob] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleProvisionAdmin(e) {
    e.preventDefault();
    if (creating) return;
    setError('');
    setMessage('');
    setCreating(true);
    try {
      const res = await fetch('/api/admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, role, password }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.error || 'Could not provision admin.');
      setName('');
      setEmail('');
      setPassword('');
      setMessage(`Provisioned administrator account for ${data.admin.email}.`);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleAdmin(adminItem) {
    if (togglingAdminId) return;
    setError('');
    setMessage('');
    setTogglingAdminId(adminItem.id);
    try {
      const res = await fetch(`/api/admins/${adminItem.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !adminItem.isActive }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.error || 'Could not update administrator.');
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setTogglingAdminId(null);
    }
  }

  async function triggerJob(endpoint, label) {
    if (runningJob) return;
    setRunningJob(endpoint);
    setError('');
    setMessage('');
    try {
      const res = await fetch(endpoint, { method: 'POST' });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.error || `Failed to run ${label}.`);
      setMessage(`${label} completed: ${JSON.stringify(data.result)}`);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setRunningJob('');
    }
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div className="border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
          {message}
        </div>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="border border-borderdark bg-charcoal p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">
            Signed-In Administrator
          </h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-zinc-400">Name</dt>
              <dd className="font-medium text-white">{currentAdmin.name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-400">Email</dt>
              <dd className="text-zinc-200">{currentAdmin.email}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-400">Role</dt>
              <dd className="font-semibold uppercase text-accent">{currentAdmin.role}</dd>
            </div>
          </dl>
        </div>

        <div className="border border-borderdark bg-charcoal p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">
            System Policy &amp; Integration Status
          </h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-zinc-400">Business Timezone</dt>
              <dd className="font-mono text-zinc-200">{systemConfig.businessTimezone}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-400">Grace Period</dt>
              <dd className="text-zinc-200">{systemConfig.gracePeriodDays} calendar days</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-400">Inactive Retention</dt>
              <dd className="text-zinc-200">{systemConfig.retentionMonths} months</dd>
            </div>
            {isSuperAdmin ? (
              <>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">Cloudflare R2 Storage</dt>
                  <dd className={systemConfig.r2Configured ? 'text-emerald-400' : 'text-amber-400'}>
                    {systemConfig.r2Configured ? 'Configured' : 'Not Configured'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">Cron Secret</dt>
                  <dd className={systemConfig.cronSecretConfigured ? 'text-emerald-400' : 'text-amber-400'}>
                    {systemConfig.cronSecretConfigured ? 'Configured' : 'Not Set'}
                  </dd>
                </div>
              </>
            ) : null}
          </dl>
        </div>
      </section>

      {isSuperAdmin ? (
        <>
          <section className="border border-borderdark bg-charcoal p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                  Scheduled Maintenance Jobs
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Daily cron runs automatically via Vercel Cron; Super Admins can also trigger manually.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={Boolean(runningJob)}
                  onClick={() => triggerJob('/api/cron/lifecycle', 'Daily Lifecycle Check')}
                  className="inline-flex items-center gap-2 border border-borderdark bg-obsidian px-4 py-2 text-xs font-semibold uppercase tracking-wider text-zinc-200 hover:border-zinc-500 disabled:opacity-50"
                >
                  {runningJob === '/api/cron/lifecycle' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5 text-accent" />
                  )}
                  Run Expiry &amp; Grace Check
                </button>
                <button
                  type="button"
                  disabled={Boolean(runningJob)}
                  onClick={() => triggerJob('/api/cron/retention', 'Six-Month Retention Purge')}
                  className="inline-flex items-center gap-2 border border-rose-500/40 bg-rose-950/30 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-rose-200 hover:bg-rose-950/60 disabled:opacity-50"
                >
                  {runningJob === '/api/cron/retention' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  Run 6-Month Inactive Purge
                </button>
              </div>
            </div>

            {systemLogs.length > 0 ? (
              <div className="mt-4 overflow-x-auto border-t border-borderdark pt-4">
                <table className="w-full text-left text-xs">
                  <thead className="text-zinc-400">
                    <tr>
                      <th className="py-2">Job</th>
                      <th className="py-2">Details</th>
                      <th className="py-2">Run At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-borderdark">
                    {systemLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 font-semibold text-white">
                          {log.action.replace(/_/g, ' ')}
                        </td>
                        <td className="py-2 text-zinc-400">
                          {formatLogDetails(log.details)}
                        </td>
                        <td className="py-2 text-zinc-400">
                          {new Date(log.createdAt).toLocaleString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="border border-borderdark bg-charcoal p-5">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                  Provision Administrator
                </h2>
              </div>

              <form onSubmit={handleProvisionAdmin} className="mt-4 space-y-3">
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                />
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@ironforge.fit"
                  className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                  >
                    <option value="admin">Admin</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                  <input
                    required
                    type="password"
                    minLength={10}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Initial password (10+ chars)"
                    className="border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 bg-accent px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-accent-hover disabled:opacity-60"
                >
                  {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Create Admin Account
                </button>
              </form>
            </div>

            <div className="border border-borderdark bg-charcoal p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                  Provisioned Administrators
                </h2>
              </div>

              <div className="mt-4 divide-y divide-borderdark">
                {initialAdmins.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{a.name}</p>
                      <p className="truncate text-xs text-zinc-400">
                        {a.email} • {a.role}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={a.id === currentAdmin.id || togglingAdminId === a.id}
                      onClick={() => handleToggleAdmin(a)}
                      className={`inline-flex items-center gap-1.5 border px-3 py-1 text-xs font-semibold uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-60 ${
                        a.isActive
                          ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                          : 'border-zinc-600 bg-obsidian text-zinc-400'
                      }`}
                    >
                      {togglingAdminId === a.id ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Updating...
                        </>
                      ) : a.isActive ? (
                        'Active'
                      ) : (
                        'Disabled'
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
