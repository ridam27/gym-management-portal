'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Pencil, Trash2, Loader2, X } from 'lucide-react';
import { parseJsonSafe } from '@/lib/fetch-json';
import ConfirmDialog from './ConfirmDialog';

const EMPTY_FORM = {
  name: '',
  description: '',
  price: '',
  durationValue: '1',
  durationUnit: 'months',
  isActive: true,
};

export default function PlansManager({ initialPlans, canManage = false }) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!modalOpen) return;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !submitting) setModalOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, submitting]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  }

  function openEdit(plan) {
    setEditingId(plan.id);
    setForm({
      name: plan.name,
      description: plan.description,
      price: String(plan.price),
      durationValue: String(plan.durationValue),
      durationUnit: plan.durationUnit,
      isActive: plan.isActive,
    });
    setError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    try {
      const url = editingId ? `/api/plans/${editingId}` : '/api/plans';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          price: Number(form.price),
          durationValue: Number(form.durationValue),
          durationUnit: form.durationUnit,
          isActive: form.isActive,
        }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.error || 'Could not save plan.');

      setModalOpen(false);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/plans/${deleteTarget.id}`, { method: 'DELETE' });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.error || 'Could not delete plan.');
      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {canManage ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 bg-accent px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" />
            Add Membership Plan
          </button>
        </div>
      ) : null}

      {error && !modalOpen ? (
        <div className="border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      ) : null}

      {initialPlans.length === 0 ? (
        <div className="border border-borderdark bg-charcoal px-6 py-12 text-center text-sm text-zinc-400">
          No membership plans created yet.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {initialPlans.map((plan) => (
            <div
              key={plan.id}
              className="flex flex-col justify-between border border-borderdark bg-charcoal p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                    <p className="text-xs text-zinc-400">
                      {plan.isActive ? 'Active Plan' : 'Inactive Plan'}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-2xl font-bold text-white">
                  ₹{Number(plan.price).toLocaleString('en-IN')}{' '}
                  <span className="text-xs font-normal text-zinc-400">
                    / {plan.durationValue} {plan.durationUnit}
                  </span>
                </p>
                <p className="mt-2 text-xs text-zinc-300">{plan.description}</p>
              </div>

              {canManage ? (
                <div className="mt-5 flex items-center justify-end gap-2 border-t border-borderdark pt-4">
                  <button
                    type="button"
                    onClick={() => openEdit(plan)}
                    className="inline-flex items-center gap-1.5 border border-borderdark bg-obsidian px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-zinc-500"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(plan)}
                    className="inline-flex items-center gap-1.5 border border-rose-500/40 bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-950/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {canManage && modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) setModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-borderdark bg-charcoal p-6"
          >
            <div className="flex items-center justify-between border-b border-borderdark pb-3">
              <h2 className="text-base font-bold text-white">
                {editingId ? 'Edit Membership Plan' : 'New Membership Plan'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {error ? (
              <div className="mt-3 border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Plan Name
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Description
                </label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Price (₹)
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Duration
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.durationValue}
                    onChange={(e) => setForm({ ...form, durationValue: e.target.value })}
                    className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Unit
                  </label>
                  <select
                    value={form.durationUnit}
                    onChange={(e) => setForm({ ...form, durationUnit: e.target.value })}
                    className="w-full border border-borderdark bg-obsidian px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                  >
                    <option value="months">Months</option>
                    <option value="days">Days</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 text-xs text-zinc-200">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="h-4 w-4 accent-rose-600"
                />
                Active (available for member assignment)
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="border border-borderdark bg-obsidian px-4 py-2 text-xs font-semibold uppercase tracking-wider text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 bg-accent px-5 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-accent-hover disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Save Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {canManage ? (
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Membership Plan?"
          description="Plans currently linked to member records cannot be deleted — mark them inactive instead."
          confirmLabel="Delete Plan"
          destructive
          loading={submitting}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      ) : null}
    </div>
  );
}
