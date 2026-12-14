import { PageHeader } from "@/components/admin/page-header";
import { Card } from "@/components/ui/card";
import { UpdatePasswordForm } from "@/components/admin/auth-forms";
import { requireAdmin } from "@/lib/auth";

export default async function SettingsPage() {
  const ctx = await requireAdmin();
  return (
    <>
      <PageHeader title="Profile settings" description="Your account and access." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="font-sans text-base font-semibold">Account</h2>
          <dl className="mt-4 space-y-4 text-sm">
            <div>
              <dt className="text-muted text-xs font-medium uppercase">Email</dt>
              <dd className="text-navy-900 mt-1 break-all">{ctx.email}</dd>
            </div>
            <div>
              <dt className="text-muted text-xs font-medium uppercase">Clinic</dt>
              <dd className="text-navy-900 mt-1">{ctx.clinicName}</dd>
            </div>
            <div>
              <dt className="text-muted text-xs font-medium uppercase">Role</dt>
              <dd className="text-navy-900 mt-1">{ctx.role.charAt(0) + ctx.role.slice(1).toLowerCase()}</dd>
            </div>
          </dl>
          <p className="bg-surface text-muted mt-6 rounded-lg p-3 text-xs leading-relaxed">
            Roles are assigned by the ClinicFlow administrator and cannot be changed from this page. Staff can view and update requests;
            admins and owners can also delete records.
          </p>
        </Card>
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 font-sans text-base font-semibold">Change password</h2>
          <UpdatePasswordForm />
        </Card>
      </div>
    </>
  );
}
