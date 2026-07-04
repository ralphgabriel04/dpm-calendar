import { describe, it, expect } from "vitest";
import {
  formatRRuleUntil,
  rruleWithUntil,
  instantBefore,
} from "@/lib/calendar/recurrence-ops";

describe("recurrence-ops", () => {
  it("formatRRuleUntil produces YYYYMMDDTHHMMSSZ (UTC)", () => {
    const d = new Date(Date.UTC(2026, 5, 4, 9, 30, 15)); // 2026-06-04T09:30:15Z
    expect(formatRRuleUntil(d)).toBe("20260604T093015Z");
  });

  it("rruleWithUntil appends UNTIL and keeps other parts", () => {
    const out = rruleWithUntil("FREQ=WEEKLY;BYDAY=MO", new Date(Date.UTC(2026, 5, 30, 23, 59, 59)));
    expect(out).toContain("FREQ=WEEKLY");
    expect(out).toContain("BYDAY=MO");
    expect(out).toContain("UNTIL=20260630T235959Z");
  });

  it("rruleWithUntil replaces an existing UNTIL and drops COUNT", () => {
    const out = rruleWithUntil(
      "FREQ=DAILY;COUNT=10;UNTIL=20250101T000000Z",
      new Date(Date.UTC(2026, 0, 1, 0, 0, 0))
    );
    expect(out).toContain("FREQ=DAILY");
    expect(out).not.toContain("COUNT=");
    expect((out.match(/UNTIL=/g) ?? []).length).toBe(1);
    expect(out).toContain("UNTIL=20260101T000000Z");
  });

  it("rruleWithUntil tolerates an RRULE: prefix", () => {
    const out = rruleWithUntil("RRULE:FREQ=WEEKLY", new Date(Date.UTC(2026, 0, 1)));
    expect(out.startsWith("FREQ=WEEKLY")).toBe(true);
    expect(out).toContain("UNTIL=");
  });

  it("instantBefore is one second earlier", () => {
    const d = new Date(Date.UTC(2026, 5, 4, 9, 0, 0));
    expect(instantBefore(d).getTime()).toBe(d.getTime() - 1000);
  });
});
