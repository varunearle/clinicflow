import { describe, expect, it } from "vitest";
import { addDays, isValidIsoDate, todayInTimeZone } from "@/lib/dates";

describe("dates", () => {
  it("computes today in the clinic timezone", () => {
    // 20:00 UTC on 14 Dec is already 15 Dec in India
    expect(todayInTimeZone("Asia/Kolkata", new Date("2026-12-14T20:00:00Z"))).toBe("2026-12-15");
  });
  it("validates calendar dates strictly", () => {
    expect(isValidIsoDate("2028-02-29")).toBe(true);
    expect(isValidIsoDate("2027-02-29")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
  });
  it("adds days across month boundaries", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
});
