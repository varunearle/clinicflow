import { describe, expect, it } from "vitest";
import { normalizePhone } from "@/lib/phone";

describe("normalizePhone", () => {
  it.each([
    ["9876543210", "+919876543210"],
    ["98765 43210", "+919876543210"],
    ["+91 98765-43210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["09876543210", "+919876543210"],
    ["+91 (600) 000-0000", "+916000000000"],
  ])("accepts Indian number %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(["12345", "5876543210", "98765432101234567", "abc9876543210", "98765<script>", "", "+91 12345 67890", "9876543210; drop table"])(
    "rejects %s",
    (input) => {
      expect(normalizePhone(input)).toBeNull();
    },
  );

  it("accepts international numbers with + when allowed", () => {
    expect(normalizePhone("+44 20 7946 0958")).toBe("+442079460958");
    expect(normalizePhone("+1 (415) 555-0100")).toBe("+14155550100");
  });

  it("rejects international numbers when not allowed", () => {
    expect(normalizePhone("+44 20 7946 0958", false)).toBeNull();
    expect(normalizePhone("9876543210", false)).toBe("+919876543210");
  });
});
