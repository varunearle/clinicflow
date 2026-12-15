import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEMO_CLINIC_ID, futureDate, service } from "./fixtures";

/**
 * Exercises the real HTTP endpoint of a running app (npm run build && npm start).
 * Each test uses its own client IP so rate-limit buckets do not interfere.
 */
const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3000";
let serviceId: string;
const phones: string[] = [];

function randomPhone() {
  const p = `9${Math.floor(100000000 + Math.random() * 899999999)}`;
  phones.push(`+91${p}`);
  return p;
}

function payload(overrides: Record<string, unknown> = {}) {
  return {
    patientName: "Integration Test",
    phone: randomPhone(),
    email: "",
    serviceId,
    preferredDate: futureDate(3),
    preferredTime: "AFTERNOON",
    message: "",
    consent: true,
    website: "",
    formStartedAt: Date.now() - 10_000,
    ...overrides,
  };
}

async function post(body: unknown, opts: { ip?: string; origin?: string | null; contentType?: string; raw?: string } = {}) {
  const headers: Record<string, string> = {
    "Content-Type": opts.contentType ?? "application/json",
    "X-Forwarded-For":
      opts.ip ?? `10.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
  };
  if (opts.origin !== null) headers.Origin = opts.origin ?? BASE;
  const res = await fetch(`${BASE}/api/appointments`, { method: "POST", headers, body: opts.raw ?? JSON.stringify(body) });
  return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, unknown> | null };
}

async function rowsFor(phone: string) {
  const { data } = await service.from("appointments").select("*").eq("phone", phone);
  return data ?? [];
}

beforeAll(async () => {
  // Start from clean rate-limit counters (local test database only).
  await service.from("rate_limits").delete().neq("key", "");
  const { data } = await service.from("services").select("id").eq("clinic_id", DEMO_CLINIC_ID).limit(1).single();
  serviceId = data!.id;
});
afterAll(async () => {
  if (phones.length) await service.from("appointments").delete().in("phone", phones);
});

describe("POST /api/appointments", () => {
  it("saves a valid enquiry to the database with status NEW", async () => {
    const p = payload({ email: "Test@Example.com", message: "Prefers a call after 5pm" });
    const res = await post(p);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ok: true, duplicate: false });
    const rows = await rowsFor(`+91${p.phone}`);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: "NEW", clinic_id: DEMO_CLINIC_ID, email: "test@example.com", admin_notes: null });
  });

  it("rejects invalid enquiries with field errors and stores nothing", async () => {
    const p = payload({ phone: "12345", preferredDate: "2020-01-01", consent: false });
    const res = await post(p);
    expect(res.status).toBe(400);
    expect(Object.keys(res.body!.fieldErrors as object)).toEqual(expect.arrayContaining(["phone", "preferredDate", "consent"]));
  });

  it("treats a repeated submission as a duplicate instead of creating a second record", async () => {
    const p = payload();
    expect((await post(p)).status).toBe(201);
    const second = await post(p);
    expect(second.status).toBe(200);
    expect(second.body).toEqual({ ok: true, duplicate: true });
    expect(await rowsFor(`+91${p.phone}`)).toHaveLength(1);
  });

  it("rejects mass-assignment attempts (status, clinic, notes)", async () => {
    for (const extra of [{ status: "CONFIRMED" }, { clinicId: randomUUID() }, { admin_notes: "x" }]) {
      const p = payload(extra);
      expect((await post(p)).status).toBe(400);
      expect(await rowsFor(`+91${p.phone}`)).toHaveLength(0);
    }
  });

  it("rejects a service that does not belong to this clinic", async () => {
    const res = await post(payload({ serviceId: randomUUID() }));
    expect(res.status).toBe(400);
  });

  it("stores markup as inert text and never echoes internals", async () => {
    const p = payload({ message: `<script>alert("x")</script>'; DROP TABLE appointments; --` });
    const res = await post(p);
    expect(res.status).toBe(201);
    const [row] = await rowsFor(`+91${p.phone}`);
    expect(row.message).toContain("DROP TABLE");
    const { count } = await service.from("appointments").select("id", { count: "exact", head: true });
    expect(count).toBeGreaterThan(0);
  });

  it("blocks spam: honeypot filled or form submitted instantly", async () => {
    expect((await post(payload({ website: "http://spam.example" }))).status).toBe(400);
    expect((await post(payload({ formStartedAt: Date.now() }))).status).toBe(400);
  });

  it("rejects cross-origin, missing origin, non-JSON and oversized requests", async () => {
    expect((await post(payload(), { origin: "https://evil.example" })).status).toBe(403);
    expect((await post(payload(), { origin: null })).status).toBe(403);
    expect((await post(payload(), { contentType: "text/plain" })).status).toBe(415);
    expect((await post(null, { raw: JSON.stringify(payload({ message: "x".repeat(20_000) })) })).status).toBe(413);
    expect((await post(null, { raw: "{not json" })).status).toBe(400);
  });

  it("does not expose error details", async () => {
    const res = await post(null, { raw: "[]" });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/stack|postgres|supabase|sql/i);
  });

  it("rate limits repeated requests from one client", async () => {
    const ip = `192.0.2.${Math.floor(Math.random() * 250)}`;
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) statuses.push((await post(payload(), { ip })).status);
    expect(statuses.slice(0, 5)).toEqual([201, 201, 201, 201, 201]);
    expect(statuses.slice(5)).toEqual([429, 429]);
  });

  it("limits enquiries per phone number even across different clients", async () => {
    const phone = randomPhone();
    const statuses: number[] = [];
    for (let d = 3; d < 7; d++) statuses.push((await post(payload({ phone, preferredDate: futureDate(d) }))).status);
    expect(statuses).toEqual([201, 201, 201, 429]);
  });

  it("only accepts POST", async () => {
    const res = await fetch(`${BASE}/api/appointments`);
    expect(res.status).toBe(405);
  });
});
