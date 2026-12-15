import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anon, createFixtures, DEMO_CLINIC_ID, futureDate, service } from "./fixtures";

let f: Awaited<ReturnType<typeof createFixtures>>;
beforeAll(async () => {
  f = await createFixtures();
});
afterAll(async () => {
  await f?.cleanup();
});

describe("anonymous visitors", () => {
  it("can read public clinic content", async () => {
    const { data, error } = await anon().from("clinics").select("id, name").eq("id", DEMO_CLINIC_ID).single();
    expect(error).toBeNull();
    expect(data?.name).toBeTruthy();
    const { data: services } = await anon().from("services").select("id").eq("clinic_id", DEMO_CLINIC_ID);
    expect(services!.length).toBeGreaterThan(0);
  });

  it("cannot read appointment records", async () => {
    const { data, error } = await anon().from("appointments").select("*");
    expect(data ?? []).toHaveLength(0);
    expect(error).not.toBeNull(); // permission denied: no SELECT grant for anon
  });

  it("cannot insert appointments directly (only through the server endpoint)", async () => {
    const { error } = await anon().from("appointments").insert({
      clinic_id: f.A.id,
      patient_name: "Direct Insert",
      phone: "+919800000001",
      preferred_date: futureDate(),
      preferred_time: "MORNING",
      consent_at: new Date().toISOString(),
    });
    expect(error).not.toBeNull();
  });

  it("cannot read memberships, rate limits or call the rate-limit function", async () => {
    expect((await anon().from("clinic_users").select("*")).error).not.toBeNull();
    expect((await anon().from("rate_limits").select("*")).error).not.toBeNull();
    expect((await anon().rpc("check_rate_limit", { p_key: "x", p_limit: 1, p_window_seconds: 60 })).error).not.toBeNull();
  });

  it("can only use the fixed rate-limit buckets", async () => {
    expect((await anon().rpc("rate_limit_hit", { p_bucket: "login", p_identifier: `t-${Date.now()}` })).data).toBe(true);
    expect((await anon().rpc("rate_limit_hit", { p_bucket: "anything", p_identifier: "x" })).error).not.toBeNull();
  });

  it("cannot provision staff accounts or read server secrets", async () => {
    const { error } = await anon().rpc("provision_staff_user", {
      p_email: `x-${Date.now()}@test.clinicflow.invalid`,
      p_password: "Password12345",
      p_clinic_slug: "demo-dental",
      p_role: "OWNER",
    });
    expect(error).not.toBeNull();
    expect(
      (
        await f.aOwner.client.rpc("provision_staff_user", {
          p_email: `y-${Date.now()}@test.clinicflow.invalid`,
          p_password: "Password12345",
          p_clinic_slug: "demo-dental",
          p_role: "OWNER",
        })
      ).error,
    ).not.toBeNull();
    // The private schema is not exposed through the Data API.
    expect(
      (
        await anon()
          .schema("private" as "public")
          .from("app_secrets" as "clinics")
          .select("*")
      ).error,
    ).not.toBeNull();
  });

  it("submit_appointment validates input, forces status NEW and rejects other clinics' services", async () => {
    const phone = `+9198${Math.floor(10000000 + Math.random() * 89999999)}`;
    const base = {
      p_clinic_slug: f.A.slug,
      p_patient_name: "Rpc Tester",
      p_phone: phone,
      p_email: "",
      p_service_id: f.A.serviceId,
      p_preferred_date: futureDate(4),
      p_preferred_time: "MORNING",
      p_message: "",
      p_client_key: `rpc-${Date.now()}`,
    };
    expect((await anon().rpc("submit_appointment", { ...base, p_phone: "12345" })).data).toBe("invalid");
    expect((await anon().rpc("submit_appointment", { ...base, p_preferred_date: "2000-01-01" })).data).toBe("invalid");
    expect((await anon().rpc("submit_appointment", { ...base, p_service_id: f.B.serviceId })).data).toBe("invalid_service");
    expect((await anon().rpc("submit_appointment", base)).data).toBe("created");
    const { data: rows } = await service.from("appointments").select("status, clinic_id, admin_notes").eq("phone", phone);
    expect(rows).toEqual([{ status: "NEW", clinic_id: f.A.id, admin_notes: null }]);
  });

  it("cannot see inactive doctors/services or unapproved testimonials", async () => {
    await service.from("doctors").insert({ clinic_id: f.A.id, name: "Hidden Doctor", is_active: false });
    await service.from("testimonials").insert({ clinic_id: f.A.id, patient_display_name: "X", content: "Unapproved review text" });
    const { data: docs } = await anon().from("doctors").select("*").eq("clinic_id", f.A.id);
    const { data: tests } = await anon().from("testimonials").select("*").eq("clinic_id", f.A.id);
    expect(docs).toHaveLength(0);
    expect(tests).toHaveLength(0);
  });

  it("cannot modify public content", async () => {
    const { data } = await anon().from("clinics").update({ name: "Hacked" }).eq("id", DEMO_CLINIC_ID).select();
    expect(data ?? []).toHaveLength(0);
    const { data: still } = await service.from("clinics").select("name").eq("id", DEMO_CLINIC_ID).single();
    expect(still!.name).not.toBe("Hacked");
  });
});

describe("tenant isolation (Clinic A vs Clinic B)", () => {
  it("clinic A users see only clinic A appointments", async () => {
    const { data } = await f.aOwner.client.from("appointments").select("id, clinic_id");
    expect(data!.length).toBeGreaterThan(0);
    expect(data!.every((r) => r.clinic_id === f.A.id)).toBe(true);
  });

  it("cannot read a clinic B appointment by id (IDOR) or by filtering on clinic_id", async () => {
    const byId = await f.aOwner.client.from("appointments").select("*").eq("id", f.B.appointmentId);
    expect(byId.data).toHaveLength(0);
    const byClinic = await f.aOwner.client.from("appointments").select("*").eq("clinic_id", f.B.id);
    expect(byClinic.data).toHaveLength(0);
  });

  it("cannot update or delete clinic B appointments", async () => {
    const upd = await f.aOwner.client
      .from("appointments")
      .update({ status: "CANCELLED", admin_notes: "x" })
      .eq("id", f.B.appointmentId)
      .select();
    expect(upd.data ?? []).toHaveLength(0);
    const del = await f.aOwner.client.from("appointments").delete().eq("id", f.B.appointmentId).select();
    expect(del.data ?? []).toHaveLength(0);
    const { data } = await service.from("appointments").select("status, admin_notes").eq("id", f.B.appointmentId).single();
    expect(data).toEqual({ status: "NEW", admin_notes: "secret note for B" });
  });

  it("cannot read clinic B's private notes, members or stats", async () => {
    const notes = await f.aOwner.client.from("appointments").select("admin_notes").eq("id", f.B.appointmentId);
    expect(notes.data).toHaveLength(0);
    const members = await f.aOwner.client.from("clinic_users").select("*").eq("clinic_id", f.B.id);
    expect(members.data).toHaveLength(0);
    const stats = await f.aOwner.client.rpc("appointment_stats", { p_clinic_id: f.B.id });
    expect(stats.data ?? []).toHaveLength(0);
  });

  it("cannot edit clinic B's public profile or content", async () => {
    const c = await f.aOwner.client.from("clinics").update({ tagline: "pwned" }).eq("id", f.B.id).select();
    expect(c.data ?? []).toHaveLength(0);
    const s = await f.aOwner.client.from("services").insert({ clinic_id: f.B.id, name: "Injected", slug: "injected" });
    expect(s.error).not.toBeNull();
  });

  it("cannot attach clinic B's service to a clinic A appointment (composite FK)", async () => {
    const { error } = await service.from("appointments").insert({
      clinic_id: f.A.id,
      patient_name: "Cross Service",
      phone: "+919800000002",
      service_id: f.B.serviceId,
      preferred_date: futureDate(),
      preferred_time: "MORNING",
      consent_at: new Date().toISOString(),
    });
    expect(error).not.toBeNull();
  });

  it("a signed-in user with no membership sees nothing", async () => {
    expect((await f.outsider.from("appointments").select("*")).data).toHaveLength(0);
    expect((await f.outsider.from("clinic_users").select("*")).data).toHaveLength(0);
  });
});

describe("roles and privilege escalation", () => {
  it("STAFF can update status and notes in their own clinic", async () => {
    const { data, error } = await f.aStaff.client
      .from("appointments")
      .update({ status: "CONTACTED", admin_notes: "Called patient" })
      .eq("id", f.A.appointmentId)
      .select("status, admin_notes");
    expect(error).toBeNull();
    expect(data).toEqual([{ status: "CONTACTED", admin_notes: "Called patient" }]);
  });

  it("STAFF cannot delete appointments", async () => {
    const del = await f.aStaff.client.from("appointments").delete().eq("id", f.A.appointmentId).select();
    expect(del.data ?? []).toHaveLength(0);
    const { data } = await service.from("appointments").select("id").eq("id", f.A.appointmentId);
    expect(data).toHaveLength(1);
  });

  it("members cannot rewrite patient details or move a record to another clinic (column grants)", async () => {
    const r1 = await f.aOwner.client.from("appointments").update({ patient_name: "Changed" }).eq("id", f.A.appointmentId);
    expect(r1.error).not.toBeNull();
    const r2 = await f.aOwner.client.from("appointments").update({ clinic_id: f.B.id }).eq("id", f.A.appointmentId);
    expect(r2.error).not.toBeNull();
  });

  it("users cannot grant themselves roles or join other clinics", async () => {
    const selfPromote = await f.aStaff.client.from("clinic_users").update({ role: "OWNER" }).eq("user_id", f.aStaff.id).select();
    expect(selfPromote.error ?? (selfPromote.data?.length === 0 ? "no rows" : null)).not.toBeNull();
    const joinB = await f.aOwner.client.from("clinic_users").insert({ clinic_id: f.B.id, user_id: f.aOwner.id, role: "OWNER" });
    expect(joinB.error).not.toBeNull();
    const addToA = await f.aOwner.client.from("clinic_users").insert({ clinic_id: f.A.id, user_id: f.bAdmin.id, role: "STAFF" });
    expect(addToA.error).not.toBeNull();
    const { data } = await service.from("clinic_users").select("role").eq("user_id", f.aStaff.id).single();
    expect(data!.role).toBe("STAFF");
  });

  it("STAFF see only their own membership row; OWNER sees their clinic team", async () => {
    const staffView = await f.aStaff.client.from("clinic_users").select("user_id");
    expect(staffView.data).toEqual([{ user_id: f.aStaff.id }]);
    const ownerView = await f.aOwner.client.from("clinic_users").select("clinic_id");
    expect(ownerView.data!.length).toBe(2);
    expect(ownerView.data!.every((r) => r.clinic_id === f.A.id)).toBe(true);
  });

  it("clinic settings: OWNER/ADMIN can edit their own clinic, STAFF cannot", async () => {
    const own = await f.aOwner.client
      .from("clinics")
      .update({ brand_color: "#1d4ed8", phone: "+91 80 0000 0000" })
      .eq("id", f.A.id)
      .select("brand_color");
    expect(own.error).toBeNull();
    expect(own.data).toEqual([{ brand_color: "#1d4ed8" }]);
    const staff = await f.aStaff.client.from("clinics").update({ phone: "+91 80 1111 1111" }).eq("id", f.A.id).select();
    expect(staff.data ?? []).toHaveLength(0);
    const { data: after } = await service.from("clinics").select("phone").eq("id", f.A.id).single();
    expect(after!.phone).toBe("+91 80 0000 0000");
  });

  it("clinic settings: nobody can change slug, demo flag or id, and brand colour must be a hex colour", async () => {
    expect((await f.aOwner.client.from("clinics").update({ slug: "hijack" }).eq("id", f.A.id)).error).not.toBeNull();
    expect((await f.aOwner.client.from("clinics").update({ is_demo: true }).eq("id", f.A.id)).error).not.toBeNull();
    expect((await f.aOwner.client.from("clinics").update({ brand_color: "red; background:url(x)" }).eq("id", f.A.id)).error).not.toBeNull();
  });

  it("ADMIN of clinic B can delete in clinic B only", async () => {
    const { data: extra } = await service
      .from("appointments")
      .insert({
        clinic_id: f.B.id,
        patient_name: "To Delete",
        phone: "+919800000003",
        preferred_date: futureDate(),
        preferred_time: "EVENING",
        consent_at: new Date().toISOString(),
      })
      .select()
      .single();
    const del = await f.bAdmin.client.from("appointments").delete().eq("id", extra!.id).select();
    expect(del.data).toHaveLength(1);
    const cross = await f.bAdmin.client.from("appointments").delete().eq("id", f.A.appointmentId).select();
    expect(cross.data ?? []).toHaveLength(0);
  });
});

describe("storage policies", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

  it("OWNER can upload an image to their clinic folder", async () => {
    const { error } = await f.aOwner.client.storage
      .from("clinic-media")
      .upload(`${f.A.id}/logo.png`, png, { contentType: "image/png", upsert: true });
    expect(error).toBeNull();
  });

  it("cannot upload into another clinic's folder", async () => {
    const { error } = await f.aOwner.client.storage.from("clinic-media").upload(`${f.B.id}/evil.png`, png, { contentType: "image/png" });
    expect(error).not.toBeNull();
  });

  it("STAFF, outsiders and anonymous visitors cannot upload", async () => {
    expect(
      (await f.aStaff.client.storage.from("clinic-media").upload(`${f.A.id}/s.png`, png, { contentType: "image/png" })).error,
    ).not.toBeNull();
    expect(
      (await f.outsider.storage.from("clinic-media").upload(`${f.A.id}/o.png`, png, { contentType: "image/png" })).error,
    ).not.toBeNull();
    expect((await anon().storage.from("clinic-media").upload(`${f.A.id}/a.png`, png, { contentType: "image/png" })).error).not.toBeNull();
  });

  it("rejects disallowed file types and oversized files", async () => {
    const html = new TextEncoder().encode("<script>alert(1)</script>");
    expect(
      (await f.aOwner.client.storage.from("clinic-media").upload(`${f.A.id}/x.html`, html, { contentType: "text/html" })).error,
    ).not.toBeNull();
    expect(
      (await f.aOwner.client.storage.from("clinic-media").upload(`${f.A.id}/x.svg`, html, { contentType: "image/svg+xml" })).error,
    ).not.toBeNull();
    const big = new Uint8Array(5 * 1024 * 1024 + 10);
    expect(
      (await f.aOwner.client.storage.from("clinic-media").upload(`${f.A.id}/big.png`, big, { contentType: "image/png" })).error,
    ).not.toBeNull();
  });

  it("rejects path traversal and nested paths", async () => {
    expect(
      (await f.aOwner.client.storage.from("clinic-media").upload(`${f.A.id}/../${f.B.id}/t.png`, png, { contentType: "image/png" })).error,
    ).not.toBeNull();
    expect(
      (await f.aOwner.client.storage.from("clinic-media").upload(`${f.A.id}/sub/dir.png`, png, { contentType: "image/png" })).error,
    ).not.toBeNull();
  });

  it("private files are readable by members of that clinic only", async () => {
    const pdf = new TextEncoder().encode("%PDF-1.4 test");
    const up = await f.aOwner.client.storage
      .from("clinic-private")
      .upload(`${f.A.id}/doc.pdf`, pdf, { contentType: "application/pdf", upsert: true });
    expect(up.error).toBeNull();
    expect((await f.aStaff.client.storage.from("clinic-private").download(`${f.A.id}/doc.pdf`)).error).toBeNull();
    expect((await f.bAdmin.client.storage.from("clinic-private").download(`${f.A.id}/doc.pdf`)).error).not.toBeNull();
    expect((await anon().storage.from("clinic-private").download(`${f.A.id}/doc.pdf`)).error).not.toBeNull();
  });
});

describe("authentication hardening", () => {
  it("the Admin API cannot create users outside provision_staff_user (sign-up lockdown trigger)", async () => {
    const { data, error } = await service.auth.admin.createUser({
      email: `bypass-${Date.now()}@test.clinicflow.invalid`,
      password: "Password12345",
      email_confirm: true,
    });
    expect(error).not.toBeNull();
    expect(data.user).toBeNull();
  });

  it("public sign-up is disabled (admins are provisioned only)", async () => {
    const { data, error } = await anon().auth.signUp({ email: `self-${Date.now()}@test.clinicflow.invalid`, password: "Password12345" });
    expect(error).not.toBeNull();
    expect(data.user).toBeNull();
  });
});
