'use client';

import {
  addDaysToDateString,
  calculateMembershipDates,
  getTodayDateString,
} from 'gym-portal-db/dates';

/**
 * Compute default start date (YYYY-MM-DD in Asia/Kolkata) for a member modal:
 * - Active member renewing before/on expiry: day after current expiry
 * - New application, expired, or inactive member: today
 */
export function getDefaultStartDateForMember(member, timeZone = 'Asia/Kolkata') {
  const today = getTodayDateString(timeZone);
  if (
    member?.memberStatus === 'active' &&
    member?.membershipExpiryDate &&
    member.membershipExpiryDate >= today
  ) {
    return addDaysToDateString(member.membershipExpiryDate, 1);
  }
  return today;
}

/**
 * Shared Start Date (editable) + Expiry Date (live-calculated from Start Date + Plan) selector.
 */
export default function MembershipDatesSelector({
  startDate,
  onStartDateChange,
  selectedPlan,
}) {
  let expiryDate = '';
  if (startDate && selectedPlan && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    try {
      const computed = calculateMembershipDates({
        todayDateStr: startDate,
        customStartDateStr: startDate,
        durationValue: Number(selectedPlan.durationValue),
        durationUnit: selectedPlan.durationUnit,
      });
      expiryDate = computed.expiryDateStr;
    } catch {
      expiryDate = '';
    }
  }

  return (
    <div className="space-y-2 border border-borderdark bg-obsidian p-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Membership Start Date
          </label>
          <input
            type="date"
            required
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            className="w-full border border-borderdark bg-charcoal px-3 py-2 text-sm text-white focus:border-accent focus:outline-none [color-scheme:dark]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Calculated Expiry Date
          </label>
          <input
            type="date"
            readOnly
            value={expiryDate}
            className="w-full cursor-not-allowed border border-borderdark bg-charcoal/60 px-3 py-2 text-sm text-zinc-200 focus:outline-none [color-scheme:dark]"
          />
        </div>
      </div>
      <p className="text-[11px] text-zinc-400">
        Expiry date updates automatically from the selected start date and plan duration.
      </p>
    </div>
  );
}
