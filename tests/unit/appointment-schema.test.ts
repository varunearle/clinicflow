import { describe, expect, it } from "vitest";
import { createAppointmentSchema, sanitizeText } from "@/lib/validation/appointment";

const now = new Date("2026-12-14T06:00:00Z"); // 11:30 IST
const schema = createAppointmentSchema({ timeZone: "Asia/Kolkata", allowInternational: true, now });
const valid = {
  patientName: "Priya Sharma",
  phone: "98765 43210",
  email: "priya@example.com",
  serviceId: "3f1d2c4b-1a2b-4c3d-8e9f-0a1b2c3d4e5f",
  preferredDate: "2026-12-20",
  preferredTime: "MORNING",
  message: "First visit",
  consent: true,
};

describe("appointment schema", () => {
  it("accepts a valid enquiry and normalises fields", () => {
    const r = schema.parse(valid);
    expect(r.phone).toBe("+919876543210");
    expect(r.email).toBe("priya@example.com");
  });
  it("treats an empty email and message as null", () => {
    const r = schema.parse({ ...valid, email: "", message: "" });
    expect(r.email).toBeNull();
    expect(r.message).toBeNull();
  });
  it("accepts today in the clinic timezone", () => {
    expect(schema.safeParse({ ...valid, preferredDate: "2026-12-14" }).success).toBe(true);
  });
  it.each([
    ["past date", { preferredDate: "2026-12-13" }],
    ["impossible date", { preferredDate: "2027-02-30" }],
    ["malformed date", { preferredDate: "20-12-2026" }],
    ["too far ahead", { preferredDate: "2027-12-20" }],
    ["invalid phone", { phone: "12345" }],
    ["invalid email", { email: "not-an-email" }],
    ["name with markup", { patientName: "<img src=x onerror=alert(1)>" }],
    ["name too short", { patientName: "A" }],
    ["name too long", { patientName: "A".repeat(101) }],
    ["message too long", { message: "x".repeat(1001) }],
    ["no consent", { consent: false }],
    ["bad service id", { serviceId: "1 OR 1=1" }],
    ["bad time", { preferredTime: "MIDNIGHT" }],
  ])("rejects %s", (_label, patch) => {
    expect(schema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
  it("rejects unknown fields (mass assignment)", () => {
    expect(schema.safeParse({ ...valid, status: "CONFIRMED" }).success).toBe(false);
    expect(schema.safeParse({ ...valid, clinicId: "00000000-0000-4000-8000-000000000002" }).success).toBe(false);
    expect(schema.safeParse({ ...valid, admin_notes: "x" }).success).toBe(false);
  });
});

describe("sanitizeText", () => {
  it("removes control and bidi characters and trims", () => {
    expect(sanitizeText("  hi\u0000 there‮  ")).toBe("hi there");
  });
  it("keeps text content as-is (rendered escaped by React)", () => {
    expect(sanitizeText("<b>hello</b>")).toBe("<b>hello</b>");
  });
});
