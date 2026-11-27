/** Shared depart/return (check-in/out) date helpers — ISO yyyy-mm-dd */

export const RETURN_BEFORE_DEPART_MSG =
  'Return date must be on or after the departure date.';

export const CHECKOUT_BEFORE_CHECKIN_MSG =
  'Check-out must be on or after the check-in date.';

/** Today as yyyy-mm-dd (local). */
export function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** True when both set and end < start (ISO date strings compare lexicographically). */
export function isEndBeforeStart(startIso, endIso) {
  if (!startIso || !endIso) return false;
  return endIso < startIso;
}

/**
 * @returns {string} empty if OK, else clear message for the end field
 */
export function endBeforeStartMessage(startIso, endIso, { checkout = false } = {}) {
  if (!isEndBeforeStart(startIso, endIso)) return '';
  return checkout ? CHECKOUT_BEFORE_CHECKIN_MSG : RETURN_BEFORE_DEPART_MSG;
}

/** `min` for the end/return input. */
export function endDateMin(startIso, fallback = '') {
  return startIso || fallback || '';
}

/**
 * When start moves past end, clear end so the user must pick a valid date.
 * @returns {{ end: string, cleared: boolean }}
 */
export function syncEndWithStart(startIso, endIso) {
  if (isEndBeforeStart(startIso, endIso)) {
    return { end: '', cleared: true };
  }
  return { end: endIso || '', cleared: false };
}
