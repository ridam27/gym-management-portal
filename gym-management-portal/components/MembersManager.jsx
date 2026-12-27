'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, RefreshCw, Loader2, X, UserPlus, List, LayoutGrid, Trash2 } from 'lucide-react';
import { parseJsonSafe } from '@/lib/fetch-json';
import StatusBadge from './StatusBadge';
import MembershipDatesSelector, { getDefaultStartDateForMember } from './MembershipDatesSelector';
import AddMemberModal from './AddMemberModal';
import ConfirmDialog from './ConfirmDialog';

const VIEW_MODE_STORAGE_KEY = 'gym-portal:members-view-mode';

export default function MembersManager({
  items,
  activePlans,
  basePath,
  initialSearch,
  initialStatus,
  allowCreate = false,
  canDelete = false,
  allowBulkDelete = false,
  totalCount = null,
  businessTimezone = 'Asia/Kolkata',
}) {
  const router = useRouter();
  const canBulkDelete =
    canDelete &&
    allowBulkDelete &&
    (initialStatus === 'expired' || initialStatus === 'inactive');
  const statusLabel = initialStatus === 'inactive' ? 'inactive' : 'expired';
  const [search, setSearch] = useState(initialSearch);
  const [selected, setSelected] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [planId, setPlanId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [viewMode, setViewMode] = useState('list');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkConfirmMode, setBulkConfirmMode] = useState(null); // 'ids' | 'all' | null

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setSelectedIds([]);
    setBulkMode(false);
    setBulkConfirmMode(null);
  }, [items, initialSearch]);

  useEffect(() => {
    if (!selected) return;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !submitting) setSelected(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, submitting]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (saved === 'list' || saved === 'grid') {
        setViewMode(saved);
      }
    } catch {
      // Ignore storage access errors in restricted environments.
    }
  }, []);

  function handleViewModeChange(mode) {
    setViewMode(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage access errors in restricted environments.
    }
  }

  const selectedPlan = activePlans.find((p) => p.id === planId) || null;
  const allPageSelected =
    items.length > 0 && items.every((m) => selectedIds.includes(m.id));
  const bulkAllCount = typeof totalCount === 'number' ? totalCount : items.length;

  function toggleSelectMember(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );
  }

  function toggleSelectAllPage() {
    if (allPageSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((m) => m.id));
    }
  }

  function exitBulkMode() {
    setBulkMode(false);
    setSelectedIds([]);
    setBulkConfirmMode(null);
  }

  async function handleConfirmDeleteMember() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setActionError('');
    setActionMessage('');

    try {
      const res = await fetch(`/api/members/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not delete member.');
      }

      const deletedName = deleteTarget.fullName;
      setDeleteTarget(null);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      setActionMessage(`Deleted member record for ${deletedName}.`);
      router.refresh();
    } catch (err) {
      setActionError(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  async function handleConfirmBulkDelete() {
    if (!bulkConfirmMode || deleting) return;
    setDeleting(true);
    setActionError('');
    setActionMessage('');

    try {
      const trimmedInitialSearch = initialSearch.trim();
      const payload =
        bulkConfirmMode === 'all'
          ? {
              mode: 'all',
              status: statusLabel,
              ...(trimmedInitialSearch ? { search: trimmedInitialSearch } : {}),
            }
          : { mode: 'ids', status: statusLabel, ids: selectedIds };

      const res = await fetch('/api/members/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(data.error || 'Bulk delete failed.');
      }

      const { deletedCount, failedCount } = data.result;
      exitBulkMode();
      if (failedCount > 0) {
        setActionError(
          `Deleted ${deletedCount} ${statusLabel} member(s), but ${failedCount} failed (check storage configuration/logs).`
        );
      } else {
        setActionMessage(`Deleted ${deletedCount} ${statusLabel} member(s).`);
      }
      router.refresh();
    } catch (err) {
      setActionError(err.message);
      setBulkConfirmMode(null);
    } finally {
      setDeleting(false);
    }
  }

  function applyFilter(e) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    const query = params.toString();
    router.push(query ? `${basePath}?${query}` : basePath);
  }

  function openMemberModal(member) {
    setSelected(member);
    const hasActiveCurrentPlan = activePlans.some((p) => p.id === member.planId);
    setPlanId(hasActiveCurrentPlan ? member.planId : activePlans[0]?.id || '');
    setStartDate(getDefaultStartDateForMember(member, businessTimezone));
    setPaymentMethod(member.paymentMethod || 'cash');
    setPaymentConfirmed(false);
    setError('');
  }

  async function handleSubmitRenewal(e) {
    e.preventDefault();
    if (!selected || submitting) return;
    setError('');
    setSubmitting(true);

    try {
      const payload = { planId, paymentMethod, startDate, paymentConfirmed };

      const res = await fetch(`/api/members/${selected.id}/renew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(data.error || 'Could not process membership renewal.');
      }

      setSelected(null);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={applyFilter}
        className="flex flex-wrap items-center gap-3 border border-borderdark bg-charcoal p-4"
      >
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by full name, email, or mobile..."
            className="w-full border border-borderdark bg-obsidian py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-accent focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="bg-accent px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-accent-hover"
        >
          Search
        </button>

        <div
          role="group"
          aria-label="Member view mode"
          className="inline-flex border border-borderdark bg-obsidian"
        >
          <button
            type="button"
            onClick={() => handleViewModeChange('list')}
            aria-pressed={viewMode === 'list'}
            title="List view"
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold uppercase tracking-wider transition ${
              viewMode === 'list'
                ? 'bg-graphite text-white'
                : 'text-zinc-400 hover:bg-graphite/50 hover:text-zinc-200'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>List</span>
          </button>
          <button
            type="button"
            onClick={() => handleViewModeChange('grid')}
            aria-pressed={viewMode === 'grid'}
            title="Grid view"
            className={`inline-flex items-center gap-1.5 border-l border-borderdark px-3 py-2 text-xs font-semibold uppercase tracking-wider transition ${
              viewMode === 'grid'
                ? 'bg-graphite text-white'
                : 'text-zinc-400 hover:bg-graphite/50 hover:text-zinc-200'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Grid</span>
          </button>
        </div>

        {canBulkDelete ? (
          <button
            type="button"
            disabled={items.length === 0 && !bulkMode}
            onClick={() => (bulkMode ? exitBulkMode() : setBulkMode(true))}
            className={`inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-40 ${
              bulkMode
                ? 'border-zinc-500 bg-graphite text-white'
                : 'border-rose-500/40 bg-rose-950/30 text-rose-200 hover:bg-rose-950/60'
            }`}
          >
            {bulkMode ? <X className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
            <span>{bulkMode ? 'Cancel Bulk' : 'Bulk Delete'}</span>
          </button>
        ) : null}

        {allowCreate ? (
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 bg-emerald-600 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-emerald-700"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Member
          </button>
        ) : null}
      </form>

      {actionError ? (
        <div className="border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          {actionError}
        </div>
      ) : null}
      {actionMessage ? (
        <div className="border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
          {actionMessage}
        </div>
      ) : null}

      {canBulkDelete && bulkMode ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-rose-500/30 bg-rose-950/20 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-zinc-200">
              <input
                type="checkbox"
                checked={allPageSelected}
                onChange={toggleSelectAllPage}
                className="h-4 w-4 accent-rose-600"
              />
              <span>Select page ({items.length})</span>
            </label>
            <span className="text-zinc-400">
              {selectedIds.length} selected
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedIds.length === 0 || deleting}
              onClick={() => setBulkConfirmMode('ids')}
              className="inline-flex items-center gap-1.5 bg-rose-600 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Selected ({selectedIds.length})
            </button>
            <button
              type="button"
              disabled={bulkAllCount === 0 || deleting}
              onClick={() => setBulkConfirmMode('all')}
              className="inline-flex items-center gap-1.5 border border-rose-500/50 bg-rose-950/50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-rose-200 hover:bg-rose-900/60 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete All {statusLabel} ({bulkAllCount})
            </button>
          </div>
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="border border-borderdark bg-charcoal px-6 py-12 text-center text-sm text-zinc-400">
          No member records matched your filter.
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {items.map((member) => {
            const isChecked = selectedIds.includes(member.id);
            return (
              <div
                key={member.id}
                className={`flex flex-col border bg-charcoal transition ${
                  bulkMode && isChecked
                    ? 'border-rose-500/80'
                    : 'border-borderdark hover:border-zinc-500'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    bulkMode ? toggleSelectMember(member.id) : openMemberModal(member)
                  }
                  aria-label={
                    bulkMode
                      ? `${isChecked ? 'Deselect' : 'Select'} ${member.fullName}`
                      : `Open ${member.fullName}`
                  }
                  className="group relative aspect-square w-full overflow-hidden border-b border-borderdark bg-obsidian text-left"
                >
                  {member.profileImageKey ? (
                    <img
                      src={`/api/members/${member.id}/photo`}
                      alt={member.fullName}
                      loading="lazy"
                      className="h-full w-full object-cover object-top transition duration-200 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-4xl font-bold uppercase tracking-wider text-zinc-500 transition duration-200 group-hover:text-zinc-400">
                      {member.fullName.slice(0, 2)}
                    </div>
                  )}
                  {canBulkDelete && bulkMode ? (
                    <div className="absolute left-2.5 top-2.5 flex items-center justify-center bg-obsidian/90 p-1">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        tabIndex={-1}
                        aria-hidden="true"
                        className="h-4 w-4 accent-rose-600"
                      />
                    </div>
                  ) : null}
                  <div className="absolute right-2.5 top-2.5 bg-obsidian/85">
                    <StatusBadge status={member.memberStatus} />
                  </div>
                </button>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <h3 className="truncate text-base font-bold text-white">{member.fullName}</h3>
                    {member.email ? (
                      <p className="truncate text-xs text-zinc-400">{member.email}</p>
                    ) : null}

                    <dl className="mt-3 space-y-1.5 border-t border-borderdark pt-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-zinc-500">Mobile</dt>
                        <dd className="font-mono text-zinc-200">{member.mobileNumber}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-zinc-500">Plan</dt>
                        <dd className="truncate text-zinc-200">{member.plan?.name || '—'}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-zinc-500">
                          {member.memberStatus === 'inactive' && member.inactiveSince
                            ? 'Inactive'
                            : 'Expiry'}
                        </dt>
                        <dd className="text-zinc-200">
                          {member.memberStatus === 'inactive' && member.inactiveSince
                            ? member.inactiveSince
                            : member.membershipExpiryDate || '—'}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openMemberModal(member)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 border border-borderdark bg-obsidian px-3 py-2 text-xs font-semibold uppercase tracking-wider text-zinc-200 hover:border-zinc-500"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {member.memberStatus === 'inactive' ? 'Reactivate' : 'Manage / Renew'}
                    </button>
                    {canDelete ? (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(member)}
                        title="Delete member"
                        aria-label={`Delete ${member.fullName}`}
                        className="inline-flex items-center justify-center border border-rose-500/40 bg-rose-950/30 p-2 text-rose-300 hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto border border-borderdark bg-charcoal">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-borderdark bg-obsidian text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <tr>
                {canBulkDelete && bulkMode ? (
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectAllPage}
                      aria-label="Select all members on page"
                      className="h-4 w-4 accent-rose-600"
                    />
                  </th>
                ) : null}
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Current Plan</th>
                <th className="px-4 py-3">Expiry / Inactive</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderdark">
              {items.map((member) => {
                const isChecked = selectedIds.includes(member.id);
                return (
                  <tr
                    key={member.id}
                    className={
                      bulkMode && isChecked
                        ? 'bg-rose-950/20 hover:bg-rose-950/30'
                        : 'hover:bg-graphite/40'
                    }
                  >
                    {canBulkDelete && bulkMode ? (
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectMember(member.id)}
                          aria-label={`Select ${member.fullName}`}
                          className="h-4 w-4 accent-rose-600"
                        />
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {member.profileImageKey ? (
                          <img
                            src={`/api/members/${member.id}/photo`}
                            alt={member.fullName}
                            className="h-10 w-10 border border-borderdark bg-obsidian object-cover object-top"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center border border-borderdark bg-obsidian text-xs font-bold uppercase text-zinc-400">
                            {member.fullName.slice(0, 2)}
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-white">{member.fullName}</p>
                          {member.email ? (
                            <p className="text-xs text-zinc-400">{member.email}</p>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-300">
                      {member.mobileNumber}
                    </td>
                    <td className="px-4 py-3 text-zinc-200">{member.plan?.name || '—'}</td>
                    <td className="px-4 py-3 text-xs text-zinc-300">
                      {member.memberStatus === 'inactive' && member.inactiveSince ? (
                        <span>Inactive since {member.inactiveSince}</span>
                      ) : (
                        <span>{member.membershipExpiryDate || '—'}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={member.memberStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openMemberModal(member)}
                          className="inline-flex items-center gap-1.5 border border-borderdark bg-obsidian px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-200 hover:border-zinc-500"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          {member.memberStatus === 'inactive' ? 'Reactivate' : 'Manage / Renew'}
                        </button>
                        {canDelete ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(member)}
                            title="Delete member"
                            aria-label={`Delete ${member.fullName}`}
                            className="inline-flex items-center justify-center border border-rose-500/40 bg-rose-950/30 p-1.5 text-rose-300 hover:bg-rose-950/60"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selected ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) setSelected(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-borderdark bg-charcoal p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-borderdark pb-4">
              <div>
                <h2 className="text-lg font-bold text-white">{selected.fullName}</h2>
                <p className="font-mono text-xs text-zinc-400">
                  {selected.mobileNumber}
                  {selected.email ? ` • ${selected.email}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error ? (
              <div className="mt-4 border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            ) : null}

            <div className="mt-5 grid gap-6 md:grid-cols-[170px_1fr]">
              <div>
                {selected.profileImageKey ? (
                  <img
                    src={`/api/members/${selected.id}/photo`}
                    alt={selected.fullName}
                    className="h-40 w-40 border border-borderdark bg-obsidian object-cover object-top"
                  />
                ) : (
                  <div className="flex h-40 w-40 items-center justify-center border border-borderdark bg-obsidian text-xl font-bold uppercase text-zinc-500">
                    {selected.fullName.slice(0, 2)}
                  </div>
                )}
                <div className="mt-3 space-y-1 text-xs text-zinc-400">
                  <StatusBadge status={selected.memberStatus} />
                  <p className="pt-1">Start: {selected.membershipStartDate || '—'}</p>
                  <p>Expiry: {selected.membershipExpiryDate || '—'}</p>
                  {selected.approvedBy ? <p>Last approved by: {selected.approvedBy.name}</p> : null}
                </div>
              </div>

              <form onSubmit={handleSubmitRenewal} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Membership Plan
                  </label>
                  <select
                    required
                    value={planId}
                    onChange={(e) => setPlanId(e.target.value)}
                    className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                  >
                    {activePlans.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.name} — ₹{Number(plan.price).toLocaleString('en-IN')} (
                        {plan.durationValue} {plan.durationUnit})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedPlan ? (
                  <div className="grid grid-cols-2 gap-3 border border-borderdark bg-obsidian p-3 text-xs">
                    <div>
                      <span className="text-zinc-400">Authoritative Amount</span>
                      <p className="mt-0.5 text-base font-bold text-white">
                        ₹{Number(selectedPlan.price).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div>
                      <span className="text-zinc-400">Duration</span>
                      <p className="mt-0.5 text-base font-bold text-white">
                        {selectedPlan.durationValue} {selectedPlan.durationUnit}
                      </p>
                    </div>
                  </div>
                ) : null}

                <MembershipDatesSelector
                  startDate={startDate}
                  onStartDateChange={setStartDate}
                  selectedPlan={selectedPlan}
                />

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <label className="flex items-start gap-2.5 border border-borderdark bg-obsidian p-3 text-xs text-zinc-200">
                  <input
                    type="checkbox"
                    checked={paymentConfirmed}
                    onChange={(e) => setPaymentConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-rose-600"
                  />
                  <span>
                    I confirm full in-person payment has been received. Membership will be
                    activated using the selected start date and plan expiry.
                  </span>
                </label>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={submitting || !planId || !paymentConfirmed}
                    className="inline-flex items-center gap-2 bg-accent px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    {selected.memberStatus === 'inactive' ? 'Confirm Reactivation' : 'Confirm Renewal'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      {allowCreate ? (
        <AddMemberModal
          open={addOpen}
          onClose={() => setAddOpen(false)}
          activePlans={activePlans}
          businessTimezone={businessTimezone}
        />
      ) : null}

      {canDelete ? (
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Member Permanently?"
          description={
            deleteTarget
              ? `This will permanently delete ${deleteTarget.fullName} (${deleteTarget.mobileNumber}) and their private photograph. This action cannot be undone.`
              : ''
          }
          confirmLabel="Delete Member"
          destructive
          loading={deleting}
          onConfirm={handleConfirmDeleteMember}
          onCancel={() => setDeleteTarget(null)}
        />
      ) : null}

      {canBulkDelete ? (
        <ConfirmDialog
          open={Boolean(bulkConfirmMode)}
          title={
            bulkConfirmMode === 'all'
              ? `Delete All ${statusLabel.charAt(0).toUpperCase() + statusLabel.slice(1)} Members?`
              : `Delete ${selectedIds.length} Selected Member(s)?`
          }
          description={
            bulkConfirmMode === 'all'
              ? initialSearch.trim()
                ? `This will permanently delete all ${bulkAllCount} ${statusLabel} member record(s) matching "${initialSearch.trim()}" and their private photographs. Active members will never be affected. This action cannot be undone.`
                : `This will permanently delete all ${bulkAllCount} ${statusLabel} member record(s) and their private photographs. Active members will never be affected. This action cannot be undone.`
              : `This will permanently delete the ${selectedIds.length} selected ${statusLabel} member record(s) and their private photographs. This action cannot be undone.`
          }
          confirmLabel={
            bulkConfirmMode === 'all'
              ? `Delete All (${bulkAllCount})`
              : `Delete Selected (${selectedIds.length})`
          }
          destructive
          loading={deleting}
          onConfirm={handleConfirmBulkDelete}
          onCancel={() => setBulkConfirmMode(null)}
        />
      ) : null}
    </div>
  );
}
