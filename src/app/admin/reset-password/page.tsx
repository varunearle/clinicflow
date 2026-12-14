import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/admin/auth-shell";
import { UpdatePasswordForm } from "@/components/admin/auth-forms";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ResetPasswordPage() {
  // Reached after /auth/confirm verified the one-time recovery link and created a session.
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login?error=link");
  return (
    <AuthShell
      title="Choose a new password"
      footer={
        <Link href="/admin" className="font-medium text-teal-700 hover:text-teal-800">
          Go to dashboard
        </Link>
      }
    >
      <UpdatePasswordForm submitLabel="Save new password" />
    </AuthShell>
  );
}
