import { describe, expect, it } from "vitest";
import { buildTelLink, buildWhatsAppLink } from "@/lib/whatsapp";

describe("buildWhatsAppLink", () => {
  it("builds a wa.me link with an encoded generic message", () => {
    const link = buildWhatsAppLink("919876543210", "Hello, I would like to enquire & book?");
    expect(link).toBe("https://wa.me/919876543210?text=Hello%2C+I+would+like+to+enquire+%26+book%3F");
  });
  it("strips formatting characters from the number", () => {
    expect(buildWhatsAppLink("+91 98765-43210", null)).toBe("https://wa.me/919876543210");
  });
  it("returns null for missing or invalid numbers", () => {
    expect(buildWhatsAppLink(null)).toBeNull();
    expect(buildWhatsAppLink("123")).toBeNull();
    expect(buildWhatsAppLink("javascript:alert(1)")).toBeNull();
  });
  it("cannot be turned into another host or path", () => {
    const link = buildWhatsAppLink("919876543210", "x/../../evil.com?y=1#z")!;
    expect(new URL(link).host).toBe("wa.me");
    expect(new URL(link).pathname).toBe("/919876543210");
  });
});

describe("buildTelLink", () => {
  it("builds tel links", () => {
    expect(buildTelLink("+91 98765 43210")).toBe("tel:+919876543210");
    expect(buildTelLink("abc")).toBeNull();
  });
});
