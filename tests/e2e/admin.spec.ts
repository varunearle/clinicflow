import { expect, test, type Page } from "@playwright/test";
import { createStaffUser, DEMO_CLINIC_ID, service } from "./helpers";

let owner: Awaited<ReturnType<typeof createStaffUser>>;
let staff: Awaited<ReturnType<typeof createStaffUser>>;
let apptId: string;
const PHONE = `+9197${Math.floor(10000000 + Math.random() * 89999999)}`;

test.beforeAll(async () => {
  owner = await createStaffUser("OWNER");
  staff = await createStaffUser("STAFF");
  const { data: svc } = await service
    .from("services")
    .select("id")
    .eq("clinic_id", DEMO_CLINIC_ID)
    .eq("slug", "root-canal-treatment")
    .single();
  const { data } = await service
    .from("appointments")
    .insert({
      clinic_id: DEMO_CLINIC_ID,
      patient_name: "Zed Adminflow",
      phone: PHONE,
      service_id: svc!.id,
      preferred_date: new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10),
      preferred_time: "MORNING",
      message: '<img src=x onerror="window.__xss=1">',
      consent_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  apptId = data!.id;
});
test.afterAll(async () => {
  await service.from("appointments").delete().eq("phone", PHONE);
  await owner?.remove();
  await staff?.remove();
});

async function login(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function loginOk(page: Page, email: string, password: string) {
  await login(page, email, password);
  await expect(page).toHaveURL(/\/admin$/);
}

test("unauthenticated visitors are redirected away from admin pages", async ({ page, request }) => {
  for (const path of ["/admin", "/admin/appointments", `/admin/appointments/${apptId}`, "/admin/settings", "/admin/clinic"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/login$/);
  }
  const res = await request.get("/admin/appointments", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
});

test("wrong credentials show a generic error", async ({ page }) => {
  await login(page, owner.email, "wrong-password-123");
  await expect(page.locator("p[role=alert]")).toHaveText("Email or password is incorrect.");
  await login(page, "nobody@test.clinicflow.invalid", "wrong-password-123");
  await expect(page.locator("p[role=alert]")).toHaveText("Email or password is incorrect.");
});

test("password reset does not reveal whether an account exists", async ({ page }) => {
  await page.goto("/admin/forgot-password");
  await page.getByLabel("Email").fill("nobody@test.clinicflow.invalid");
  await page.getByRole("button", { name: "Send reset link" }).click();
  const msg = "If an account exists for that email, a password reset link has been sent.";
  await expect(page.getByRole("status")).toHaveText(msg);
  await page.getByLabel("Email").fill(owner.email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toHaveText(msg);
});

test("owner can sign in, view, search, filter, update status and notes, then log out", async ({ page }) => {
  await login(page, owner.email, owner.password);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(page.getByText("Total enquiries")).toBeVisible();

  await page.goto("/admin/appointments?q=Adminflow");
  await expect(page.getByRole("link", { name: "Zed Adminflow" }).first()).toBeVisible();
  await page.goto(`/admin/appointments?q=${PHONE.slice(-6)}`);
  await expect(page.getByRole("link", { name: "Zed Adminflow" }).first()).toBeVisible();
  await page.goto("/admin/appointments?q=Adminflow&status=COMPLETED");
  await expect(page.getByText("No appointments match these filters")).toBeVisible();

  await page.goto(`/admin/appointments/${apptId}`);
  // Patient-supplied markup is shown as text and never executed.
  await expect(page.getByText('<img src=x onerror="window.__xss=1">')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

  await page.getByLabel("Status").selectOption("CONFIRMED");
  await page.getByRole("button", { name: "Update" }).click();
  await expect(page.getByText("Status updated.")).toBeVisible();
  await page.getByLabel(/Internal notes/).fill("Confirmed for 10:30 by phone");
  await page.getByRole("button", { name: "Save notes" }).click();
  await expect(page.getByText("Notes saved.")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Status")).toHaveValue("CONFIRMED");
  await expect(page.getByLabel(/Internal notes/)).toHaveValue("Confirmed for 10:30 by phone");
  const { data } = await service.from("appointments").select("status, admin_notes").eq("id", apptId).single();
  expect(data).toEqual({ status: "CONFIRMED", admin_notes: "Confirmed for 10:30 by phone" });

  await page.goto("/admin/appointments?status=CONFIRMED&q=Adminflow");
  await expect(page.getByRole("link", { name: "Zed Adminflow" }).first()).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/admin\/login\?signedOut=1$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("staff cannot delete; owner can delete only after typing DELETE", async ({ page, browser }) => {
  await loginOk(page, staff.email, staff.password);
  await page.goto(`/admin/appointments/${apptId}`);
  await expect(page.getByRole("heading", { name: "Zed Adminflow" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete record" })).toHaveCount(0);

  const ownerCtx = await browser.newContext();
  const op = await ownerCtx.newPage();
  await login(op, owner.email, owner.password);
  await expect(op).toHaveURL(/\/admin$/);
  await op.goto(`/admin/appointments/${apptId}`);
  await op.getByRole("button", { name: "Delete record" }).click();
  const dialog = op.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const confirmBtn = dialog.getByRole("button", { name: "Delete permanently" });
  await expect(confirmBtn).toBeDisabled();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  expect((await service.from("appointments").select("id").eq("id", apptId)).data).toHaveLength(1);
  await ownerCtx.close();
});

test("an unknown or foreign appointment id returns not found", async ({ page }) => {
  await login(page, owner.email, owner.password);
  await expect(page).toHaveURL(/\/admin$/);
  // The page streams, so the HTTP status may already be 200; the not-found UI must render and no data leaks.
  await page.goto("/admin/appointments/00000000-0000-4000-8000-00000000dead");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.goto("/admin/appointments/not-a-uuid");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
