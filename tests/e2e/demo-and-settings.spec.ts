import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createStaffUser, DEMO_CLINIC_ID, service } from "./helpers";

let owner: Awaited<ReturnType<typeof createStaffUser>>;
let staff: Awaited<ReturnType<typeof createStaffUser>>;
let original: { tagline: string | null; brand_color: string | null; opening_hours: unknown } | null = null;

test.beforeAll(async () => {
  owner = await createStaffUser("OWNER");
  staff = await createStaffUser("STAFF");
  const { data } = await service.from("clinics").select("tagline, brand_color, opening_hours").eq("id", DEMO_CLINIC_ID).single();
  original = data;
});
test.afterAll(async () => {
  if (original) await service.from("clinics").update(original).eq("id", DEMO_CLINIC_ID);
  await owner?.remove();
  await staff?.remove();
});

async function loginOk(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test("demo clinic without contact details shows labelled demo buttons, not invented numbers", async ({ page }) => {
  await page.goto("/#contact");
  const contact = page.locator("#contact");
  await expect(contact.locator('a[href^="tel:"]')).toHaveCount(0);
  await expect(contact.locator('a[href*="wa.me"]')).toHaveCount(0);
  await contact.getByRole("button", { name: /Chat on WhatsApp/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("WhatsApp button (demo)");
  await expect(dialog).toContainText("Pre-filled message");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await contact.getByRole("button", { name: /Call the clinic/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Call button (demo)");
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("owner edits clinic settings and the public site updates", async ({ page }) => {
  await loginOk(page, owner.email, owner.password);
  await page.getByRole("link", { name: "Clinic settings" }).first().click();
  await expect(page.getByRole("heading", { name: "Clinic settings" })).toBeVisible();

  // Validation errors are shown next to the field and nothing is saved.
  await page.getByLabel("Accent colour").fill("#ffff00");
  await page.getByRole("button", { name: "Save clinic settings" }).click();
  await expect(page.getByText("too light for white button text")).toBeVisible();

  const tagline = `Gentle dentistry, test ${Date.now()}`;
  await page.getByLabel("Accent colour").fill("#1d4ed8");
  await page.getByLabel("Tagline").fill(tagline);
  await page.getByLabel("Saturday closing time").fill("14:00");
  await page.getByRole("button", { name: "Save clinic settings" }).click();
  await expect(page.getByText("Clinic settings saved.")).toBeVisible();

  const { data } = await service.from("clinics").select("tagline, brand_color, opening_hours").eq("id", DEMO_CLINIC_ID).single();
  expect(data).toMatchObject({ tagline, brand_color: "#1d4ed8" });
  expect(data!.opening_hours).toContainEqual({ day: "Saturday", open: "10:00", close: "14:00" });

  await page.goto("/");
  await expect(page.getByText(tagline).first()).toBeVisible();
  const bookBg = await page
    .getByRole("main")
    .getByRole("link", { name: "Book Appointment" })
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bookBg).toBe("rgb(29, 78, 216)");
  await expect(page.locator("#contact")).toContainText("14:00");
});

test("staff can view but not change clinic settings", async ({ page }) => {
  await loginOk(page, staff.email, staff.password);
  await page.goto("/admin/clinic");
  await expect(page.getByText("Only clinic owners and admins can change them.")).toBeVisible();
  await expect(page.getByLabel("Clinic name")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Save clinic settings" })).toHaveCount(0);
});

test("admin pages have no automated WCAG A/AA violations", async ({ page }) => {
  await loginOk(page, owner.email, owner.password);
  for (const path of ["/admin", "/admin/appointments", "/admin/clinic", "/admin/settings"]) {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations.map((v) => `${path} ${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
  }
});
