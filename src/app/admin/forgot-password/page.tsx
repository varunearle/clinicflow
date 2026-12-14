import Link from "next/link";
import { AuthShell } from "@/components/admin/auth-shell";
import { ForgotPasswordForm } from "@/components/admin/auth-forms";

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your staff email and we will send a reset link if an account exists."
      footer={
        <Link href="/admin/login" className="font-medium text-teal-700 hover:text-teal-800">
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
