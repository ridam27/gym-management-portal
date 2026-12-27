import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToDateString,
  addMonthsToDateString,
  calculateMembershipDates,
  getGracePeriodExpiryCutoff,
  getRetentionCutoffDate,
  getTodayDateString,
} from '../src/dates.js';

test('addMonthsToDateString handles month-end and leap years accurately', () => {
  assert.equal(addMonthsToDateString('2024-01-31', 1), '2024-02-29'); // leap year
  assert.equal(addMonthsToDateString('2025-01-31', 1), '2025-02-28'); // non-leap year
  assert.equal(addMonthsToDateString('2026-03-31', 1), '2026-04-30');
  assert.equal(addMonthsToDateString('2026-08-31', -6), '2026-02-28');
});

test('calculateMembershipDates starts today for new/expired/inactive members', () => {
  const resMonths = calculateMembershipDates({
    todayDateStr: '2026-01-01',
    memberStatus: 'pending',
    durationValue: 1,
    durationUnit: 'months',
  });
  assert.equal(resMonths.startDateStr, '2026-01-01');
  assert.equal(resMonths.expiryDateStr, '2026-02-01');

  const resThreeMonths = calculateMembershipDates({
    todayDateStr: '2026-01-23',
    memberStatus: 'pending',
    durationValue: 3,
    durationUnit: 'months',
  });
  assert.equal(resThreeMonths.startDateStr, '2026-01-23');
  assert.equal(resThreeMonths.expiryDateStr, '2026-04-23');

  const resDays = calculateMembershipDates({
    todayDateStr: '2026-05-10',
    memberStatus: 'expired',
    currentExpiryDateStr: '2026-05-01',
    durationValue: 30,
    durationUnit: 'days',
  });
  assert.equal(resDays.startDateStr, '2026-05-10');
  assert.equal(resDays.expiryDateStr, '2026-06-08');
});

test('calculateMembershipDates chains immediately after existing expiry when renewed before expiry', () => {
  const renewed = calculateMembershipDates({
    todayDateStr: '2026-01-20',
    currentExpiryDateStr: '2026-01-31',
    memberStatus: 'active',
    durationValue: 3,
    durationUnit: 'months',
  });
  assert.equal(renewed.startDateStr, '2026-02-01');
  assert.equal(renewed.expiryDateStr, '2026-05-01');
});

test('calculateMembershipDates respects customStartDateStr and rejects invalid calendar dates', () => {
  const custom = calculateMembershipDates({
    todayDateStr: '2026-11-26',
    customStartDateStr: '2026-12-01',
    memberStatus: 'pending',
    durationValue: 3,
    durationUnit: 'months',
  });
  assert.equal(custom.startDateStr, '2026-12-01');
  assert.equal(custom.expiryDateStr, '2027-03-01');

  assert.throws(
    () =>
      calculateMembershipDates({
        todayDateStr: '2026-11-26',
        customStartDateStr: '2026-02-30',
        durationValue: 1,
        durationUnit: 'months',
      }),
    /Invalid calendar date/
  );
});

test('grace period and 6-month retention cutoffs use exact calendar dates', () => {
  assert.equal(getGracePeriodExpiryCutoff('2026-03-31'), '2026-03-01');
  assert.equal(getRetentionCutoffDate('2026-08-31'), '2026-02-28');
  assert.equal(addDaysToDateString('2024-02-28', 1), '2024-02-29');
  assert.match(getTodayDateString('Asia/Kolkata'), /^\d{4}-\d{2}-\d{2}$/);
});
