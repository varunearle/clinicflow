import { describe, expect, it } from "vitest";
import { brandStyle, contrastWithWhite, isAccessibleBrandColor } from "@/lib/brand";
import { clinicSettingsSchema, WEEK_DAYS } from "@/lib/validation/clinic";

const hours = WEEK_DAYS.map((day) => (day === "Sunday" ? { day, closed: true } : { day, closed: false, open: "09:00", close: "18:00" }));
const valid = {
  name: "Smile Care Dental",
  tagline: "",
  description: "",
  phone: "+91 80 1234 5678",
  whatsapp_number: "+91 98765-43210",
  whatsapp_message: "Hello",
  email: "Front.Desk@Example.com",
  address: "",
  city: "Pune",
  state: "",
  postal_code: "",
  maps_url: "",
  maps_embed_url: "",
  brand_color: "",
  opening_hours: hours,
};

describe("brand colour", () => {
  it("computes WCAG contrast against white", () => {
    expect(contrastWithWhite("#000000")).toBeCloseTo(21, 0);
    expect(contrastWithWhite("#ffffff")).toBeCloseTo(1, 5);
    expect(contrastWithWhite("#187a74")).toBeGreaterThan(4.5);
  });
  it("only applies accessible colours", () => {
    expect(isAccessibleBrandColor("#187a74")).toBe(true);
    expect(isAccessibleBrandColor("#7fffd4")).toBe(false);
    expect(brandStyle("#7fffd4")).toBeUndefined();
    expect(brandStyle(null)).toBeUndefined();
    expect(brandStyle("#1d4ed8")).toMatchObject({ "--color-teal-600": "#1d4ed8" });
  });
});

describe("clinic settings schema", () => {
  it("accepts valid settings and normalises values", () => {
    const r = clinicSettingsSchema.parse(valid);
    expect(r.whatsapp_number).toBe("919876543210");
    expect(r.email).toBe("front.desk@example.com");
    expect(r.tagline).toBeNull();
    expect(r.brand_color).toBeNull();
    expect(r.opening_hours[6]).toEqual({ day: "Sunday", closed: true });
    expect(r.opening_hours[0]).toEqual({ day: "Monday", open: "09:00", close: "18:00" });
  });
  it("rejects unknown fields such as slug or is_demo (mass assignment)", () => {
    expect(clinicSettingsSchema.safeParse({ ...valid, slug: "other" }).success).toBe(false);
    expect(clinicSettingsSchema.safeParse({ ...valid, is_demo: false }).success).toBe(false);
  });
  it("rejects invalid contact details", () => {
    expect(clinicSettingsSchema.safeParse({ ...valid, whatsapp_number: "12345" }).success).toBe(false);
    expect(clinicSettingsSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
    expect(clinicSettingsSchema.safeParse({ ...valid, phone: "call me" }).success).toBe(false);
  });
  it("only accepts https maps links and Google embed URLs", () => {
    expect(clinicSettingsSchema.safeParse({ ...valid, maps_url: "javascript:alert(1)" }).success).toBe(false);
    expect(clinicSettingsSchema.safeParse({ ...valid, maps_embed_url: "https://evil.example/embed" }).success).toBe(false);
    expect(clinicSettingsSchema.safeParse({ ...valid, maps_embed_url: "https://www.google.com/maps/embed?pb=abc" }).success).toBe(true);
  });
  it("rejects low-contrast or malformed brand colours", () => {
    expect(clinicSettingsSchema.safeParse({ ...valid, brand_color: "#ffff00" }).success).toBe(false);
    expect(clinicSettingsSchema.safeParse({ ...valid, brand_color: "red" }).success).toBe(false);
    expect(clinicSettingsSchema.parse({ ...valid, brand_color: "#1D4ED8" }).brand_color).toBe("#1d4ed8");
  });
  it("rejects opening times that end before they start, and incomplete weeks", () => {
    const bad = hours.map((h, i) => (i === 0 ? { ...h, open: "18:00", close: "09:00" } : h));
    expect(clinicSettingsSchema.safeParse({ ...valid, opening_hours: bad }).success).toBe(false);
    expect(clinicSettingsSchema.safeParse({ ...valid, opening_hours: hours.slice(0, 6) }).success).toBe(false);
  });
  it("strips control characters and markup stays inert text", () => {
    const r = clinicSettingsSchema.parse({ ...valid, name: "Smile\u0000 <b>Care</b>" });
    expect(r.name).toBe("Smile <b>Care</b>");
  });
});
