import { expect, test } from "@playwright/test";
import { DEMO_CLINIC_ID, service } from "./helpers";

const TEST_WA = "919000000001";
const createdPhones: string[] = [];

test.beforeAll(async () => {
  // Give the demo clinic a test WhatsApp number for the duration of the test.
  await service.from("clinics").update({ whatsapp_number: TEST_WA }).eq("id", DEMO_CLINIC_ID);
});
test.afterAll(async () => {
  await service.from("clinics").update({ whatsapp_number: null }).eq("id", DEMO_CLINIC_ID);
  if (createdPhones.length) await service.from("appointments").delete().in("phone", createdPhones);
});

test("home page loads with hero, sections and no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(m.text()));
  // Remote images are fetched by the image optimizer; a sandbox without internet access cannot
  // reach images.unsplash.com, so only non-image server errors fail this test.
  page.on("response", (r) => r.status() >= 500 && !r.url().includes("/_next/image") && errors.push(`${r.status()} ${r.url()}`));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page).toHaveTitle(/ClinicFlow Demo Dental/);
  for (const id of ["about", "treatments", "doctors", "testimonials", "contact"]) {
    await expect(page.locator(`#${id}`)).toBeAttached();
  }
  await expect(page.getByText("Demonstration website.")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(errors, errors.join("\n")).toHaveLength(0);
});

test("desktop navigation links work", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Treatments" }).click();
  await expect(page).toHaveURL(/\/treatments$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Treatments");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Our Doctors" }).click();
  await expect(page).toHaveURL(/\/#doctors$/);
  await page.getByRole("link", { name: "Book Appointment" }).first().click();
  await expect(page).toHaveURL(/\/book$/);
});

test("mobile menu opens, navigates and closes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  const mobile = page.getByRole("navigation", { name: "Mobile" });
  await expect(mobile).toBeVisible();
  await mobile.getByRole("link", { name: "Contact" }).click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(mobile).toBeHidden();
});

test("all eight treatments and the doctor profiles are displayed", async ({ page }) => {
  await page.goto("/treatments");
  const names = [
    "Dental Implants",
    "Root Canal Treatment",
    "Teeth Whitening",
    "Braces and Aligners",
    "Professional Teeth Cleaning",
    "General Dentistry",
    "Tooth Extraction",
    "Cosmetic Dentistry",
  ];
  for (const n of names) await expect(page.getByRole("heading", { name: n, level: 2 })).toBeVisible();
  await page.goto("/#doctors");
  await expect(page.locator("#doctors").getByRole("heading", { level: 3 })).toHaveCount(2);
});

test("contact links and WhatsApp link are correct", async ({ page }) => {
  await page.goto("/#contact");
  const wa = page.locator("#contact").getByRole("link", { name: "Chat on WhatsApp" });
  const href = await wa.getAttribute("href");
  expect(href).toMatch(new RegExp(`^https://wa\\.me/${TEST_WA}\\?text=`));
  expect(await wa.getAttribute("rel")).toContain("noopener");
  await expect(page.getByRole("link", { name: /WhatsApp us/ })).toHaveAttribute("href", href!);
  const directions = page.locator("#contact").getByRole("link", { name: "Get directions" });
  await expect(directions).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\//);
  await page.getByRole("link", { name: "Privacy Policy" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy Policy" })).toBeVisible();
  await page.goto("/terms");
  await expect(page.getByRole("heading", { level: 1, name: "Terms and Conditions" })).toBeVisible();
});

test("booking form validates on the client", async ({ page }) => {
  await page.goto("/book");
  await page.getByRole("button", { name: "Send appointment request" }).click();
  await expect(page.locator("#patientName")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#phone")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#consent-error")).toBeVisible();
  await page.getByLabel("Phone number").fill("12345");
  await page.getByRole("button", { name: "Send appointment request" }).click();
  await expect(page.locator("#phone-error")).toContainText("10-digit");
});

test("a valid booking reaches the database and shows a confirmation", async ({ page }) => {
  const phone = `9${Math.floor(100000000 + Math.random() * 899999999)}`;
  createdPhones.push(`+91${phone}`);
  await page.goto("/book?treatment=teeth-whitening");
  await expect(page.getByLabel("Treatment")).toHaveValue(/.+/);
  await page.getByLabel("Full name").fill("Asha Bookingtest");
  await page.getByLabel("Phone number").fill(phone);
  const d = new Date(Date.now() + 4 * 864e5).toISOString().slice(0, 10);
  await page.getByLabel("Preferred date").fill(d);
  await page.getByLabel("Preferred time").selectOption("EVENING");
  await page.getByLabel("Anything we should know?").fill("<b>bold?</b> please call");
  await page.getByRole("checkbox").check();
  await page.waitForTimeout(3200); // minimum human fill time (spam protection)
  const submit = page.getByRole("button", { name: "Send appointment request" });
  await submit.click();
  await expect(page.getByRole("heading", { name: "Request received" })).toBeVisible();
  await expect(page.getByText("This is not yet a confirmed booking.")).toBeVisible();
  const { data } = await service.from("appointments").select("status, preferred_time, services(slug)").eq("phone", `+91${phone}`);
  expect(data).toHaveLength(1);
  expect(data![0]).toMatchObject({ status: "NEW", preferred_time: "EVENING", services: { slug: "teeth-whitening" } });
});

test("security headers are present", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("script-src 'self' 'nonce-");
  expect(h["content-security-policy"]).not.toMatch(/script-src[^;]*unsafe-inline/);
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["permissions-policy"]).toContain("camera=()");
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("SEO files are served", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/treatments");
});
