import { redirect } from "next/navigation";
import { AuthShell } from "@/components/admin/auth-shell";
import { LoginForm } from "@/components/admin/auth-forms";
import { getAdminContext } from "@/lib/auth";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ signedOut?: string; error?: string }> }) {
  if (await getAdminContext()) redirect("/admin");
  const params = await searchParams;
  return (
    <AuthShell
      title="Staff sign in"
      subtitle="For authorised clinic staff only."
      footer="Accounts are created by the clinic owner. There is no public sign-up."
    >
      {params.signedOut ? (
        <p role="status" className="bg-surface text-navy-800 mb-4 rounded-lg p-3 text-sm">
          You have been signed out.
        </p>
      ) : null}
      {params.error === "link" ? (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          That link is invalid or has expired. Please request a new one.
        </p>
      ) : null}
      <LoginForm />
    </AuthShell>
  );
}
