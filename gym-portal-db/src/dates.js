export const DEFAULT_BUSINESS_TIMEZONE = process.env.BUSINESS_TIMEZONE || 'Asia/Kolkata';
export const GRACE_PERIOD_DAYS = 30;
export const INACTIVE_RETENTION_MONTHS = 6;

/**
 * Format an instant as a YYYY-MM-DD calendar date in the business timezone.
 */
export function getTodayDateString(timeZone = DEFAULT_BUSINESS_TIMEZONE, now = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

/**
 * Parse a YYYY-MM-DD string into numeric year, month (1-12), day (1-31).
 */
export function parseDateString(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error(`Invalid calendar date string: ${dateStr}`);
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() + 1 !== month ||
    dt.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: ${dateStr}`);
  }
  return { year, month, day };
}

/**
 * Format year, month (1-12), day (1-31) into YYYY-MM-DD.
 */
export function formatDateParts(year, month, day) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Convert a YYYY-MM-DD string into a UTC midnight Date for PostgreSQL DATE columns.
 */
export function dateStringToDbDate(dateStr) {
  if (!dateStr) return null;
  const { year, month, day } = parseDateString(dateStr);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Convert a Date (from PostgreSQL DATE column) into a YYYY-MM-DD string.
 */
export function dbDateToDateString(date) {
  if (!date) return null;
  const d = date instanceof Date ? date : new Date(date);
  return formatDateParts(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/**
 * Return the number of days in a given Gregorian calendar month.
 */
export function getDaysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Add (or subtract) exact calendar days to a YYYY-MM-DD string.
 */
export function addDaysToDateString(dateStr, days) {
  const { year, month, day } = parseDateString(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return formatDateParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Add (or subtract) calendar months to a YYYY-MM-DD string, clamping month-end and leap-year dates safely.
 */
export function addMonthsToDateString(dateStr, months) {
  const { year, month, day } = parseDateString(dateStr);
  const zeroBasedMonth = month - 1 + months;
  const targetYear = year + Math.floor(zeroBasedMonth / 12);
  const targetMonthIndex = ((zeroBasedMonth % 12) + 12) % 12;
  const targetMonth = targetMonthIndex + 1;
  const maxDay = getDaysInMonth(targetYear, targetMonth);
  const clampedDay = Math.min(day, maxDay);
  return formatDateParts(targetYear, targetMonth, clampedDay);
}

/**
 * Compute start and expiry calendar dates for a membership approval or renewal.
 *
 * Rules:
 * - If renewing an active membership before or on its expiry date, start the day after current expiry.
 * - Otherwise (new, expired, or inactive), start on the approval date (today).
 * - Expiry date for month-based plans lands on the same day-of-month (clamped to month-end if needed),
 *   e.g. Jan 23 + 3 months = Apr 23. Day-based plans remain inclusive (start + durationValue - 1).
 */
export function calculateMembershipDates({
  todayDateStr,
  customStartDateStr = null,
  currentExpiryDateStr = null,
  memberStatus = 'pending',
  durationValue,
  durationUnit,
}) {
  if (!Number.isInteger(durationValue) || durationValue <= 0) {
    throw new Error('Membership plan durationValue must be a positive integer.');
  }

  let startDateStr = todayDateStr;
  if (customStartDateStr) {
    parseDateString(customStartDateStr);
    startDateStr = customStartDateStr;
  } else if (
    memberStatus === 'active' &&
    currentExpiryDateStr &&
    currentExpiryDateStr >= todayDateStr
  ) {
    startDateStr = addDaysToDateString(currentExpiryDateStr, 1);
  }

  let expiryDateStr;
  if (durationUnit === 'days') {
    expiryDateStr = addDaysToDateString(startDateStr, durationValue - 1);
  } else if (durationUnit === 'months') {
    expiryDateStr = addMonthsToDateString(startDateStr, durationValue);
  } else {
    throw new Error(`Unsupported durationUnit: ${durationUnit}`);
  }

  return {
    startDateStr,
    expiryDateStr,
    startDate: dateStringToDbDate(startDateStr),
    expiryDate: dateStringToDbDate(expiryDateStr),
  };
}

/**
 * Calculate the grace period cutoff date: memberships with expiryDateStr < expiryCutoffDateStr
 * have passed the 30-calendar-day grace period and become inactive.
 */
export function getGracePeriodExpiryCutoff(todayDateStr) {
  return addDaysToDateString(todayDateStr, -GRACE_PERIOD_DAYS);
}

/**
 * Calculate the 6-month inactivity retention cutoff date: inactive members with
 * inactiveSince <= retentionCutoffDateStr are eligible for permanent deletion.
 */
export function getRetentionCutoffDate(todayDateStr) {
  return addMonthsToDateString(todayDateStr, -INACTIVE_RETENTION_MONTHS);
}
