import { expect, test } from "@playwright/test";
import { createStaffUser } from "./helpers";

const WIDTHS = [360, 390, 768, 1024, 1440];
const PUBLIC_PAGES = ["/", "/treatments", "/book", "/privacy", "/admin/login"];

for (const width of WIDTHS) {
  test(`no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of PUBLIC_PAGES) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} overflows by ${overflow}px at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
}

test("admin pages fit mobile and desktop widths", async ({ page }) => {
  const user = await createStaffUser("ADMIN");
  try {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password").fill(user.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/admin", "/admin/appointments", "/admin/settings"]) {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${path} overflows by ${overflow}px at ${width}px`).toBeLessThanOrEqual(0);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page.locator("#admin-mobile-nav").getByRole("link", { name: "Appointments" }).click();
    await expect(page).toHaveURL(/\/admin\/appointments$/);
  } finally {
    await user.remove();
  }
});
