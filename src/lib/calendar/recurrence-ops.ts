/**
 * Pure helpers for recurring-event write operations (Wave 4.5).
 *
 * Kept side-effect free so they can be unit-tested without a DB
 * (see tests/lib/recurrence-ops.test.ts). The stored `rrule` is the RRULE
 * parameter string produced by RecurrenceSelector, e.g. "FREQ=WEEKLY;BYDAY=MO"
 * (no DTSTART, no "RRULE:" prefix — though we tolerate both).
 */

/** Format a Date as an RRULE UTC UNTIL value: YYYYMMDDTHHMMSSZ. */
export function formatRRuleUntil(date: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}` +
    `T${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}Z`
  );
}

/**
 * Return the rrule truncated to end at `until` (inclusive of the UTC instant).
 * Removes any existing UNTIL/COUNT (they are mutually exclusive with a new
 * UNTIL) and keeps every other rule part (FREQ, INTERVAL, BYDAY, …).
 */
export function rruleWithUntil(rrule: string, until: Date): string {
  const line = (rrule.replace(/^RRULE:/i, "").split("\n").pop() ?? rrule).trim();
  const parts = line
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((p) => {
      const key = p.split("=")[0]?.toUpperCase();
      return key !== "UNTIL" && key !== "COUNT";
    });
  parts.push(`UNTIL=${formatRRuleUntil(until)}`);
  return parts.join(";");
}

/**
 * The instant just before an occurrence — used as the UNTIL when splitting a
 * series with "this and following" (so the occurrence itself is excluded from
 * the truncated master).
 */
export function instantBefore(occurrence: Date): Date {
  return new Date(occurrence.getTime() - 1000);
}
