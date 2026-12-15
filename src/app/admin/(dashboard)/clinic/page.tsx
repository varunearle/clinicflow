import { PageHeader } from "@/components/admin/page-header";
import { ClinicSettingsForm } from "@/components/admin/clinic-settings-form";
import { Alert } from "@/components/ui/alert";
import { requireAdmin, roleAtLeast } from "@/lib/auth";
import { parseOpeningHours } from "@/lib/data/clinic";
import { WEEK_DAYS } from "@/lib/validation/clinic";

export const metadata = { title: "Clinic settings" };

export default async function ClinicSettingsPage() {
  const ctx = await requireAdmin();
  const { data: clinic, error } = await ctx.supabase.from("clinics").select("*").eq("id", ctx.clinicId).single();
  if (error || !clinic) throw new Error("Unable to load clinic settings.");

  const saved = parseOpeningHours(clinic.opening_hours);
  const hours = WEEK_DAYS.map((day) => {
    const h = saved.find((s) => s.day === day);
    return h && !h.closed && h.open && h.close
      ? { day, closed: false, open: h.open, close: h.close }
      : { day, closed: h ? Boolean(h.closed) : day === "Sunday", open: "09:30", close: "19:00" };
  });

  const canEdit = roleAtLeast(ctx.role, "ADMIN");
  return (
    <>
      <PageHeader title="Clinic settings" description="Contact details, opening hours and branding shown on your public website." />
      {!canEdit ? (
        <Alert tone="info" className="mb-6">
          You can view these settings. Only clinic owners and admins can change them.
        </Alert>
      ) : null}
      <ClinicSettingsForm
        canEdit={canEdit}
        initial={{
          name: clinic.name,
          tagline: clinic.tagline ?? "",
          description: clinic.description ?? "",
          phone: clinic.phone ?? "",
          whatsapp_number: clinic.whatsapp_number ?? "",
          whatsapp_message: clinic.whatsapp_message ?? "",
          email: clinic.email ?? "",
          address: clinic.address ?? "",
          city: clinic.city ?? "",
          state: clinic.state ?? "",
          postal_code: clinic.postal_code ?? "",
          maps_url: clinic.maps_url ?? "",
          maps_embed_url: clinic.maps_embed_url ?? "",
          brand_color: clinic.brand_color ?? "",
          opening_hours: hours,
        }}
      />
    </>
  );
}
