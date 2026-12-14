"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { loginAction, requestPasswordResetAction, updatePasswordAction, type AuthFormState } from "@/app/admin/auth-actions";

function Notice({ state }: { state: AuthFormState }) {
  if (state?.error)
    return (
      <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
        {state.error}
      </p>
    );
  if (state?.message)
    return (
      <p role="status" className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">
        {state.message}
      </p>
    );
  return null;
}

function Submit({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <Button type="submit" className="w-full" disabled={pending} aria-busy={pending}>
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
      {pending ? pendingLabel : label}
    </Button>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Notice state={state} />
      <Field id="email" label="Email" required>
        <Input id="email" name="email" type="email" autoComplete="username" required maxLength={254} />
      </Field>
      <Field id="password" label="Password" required>
        <Input id="password" name="password" type="password" autoComplete="current-password" required maxLength={200} />
      </Field>
      <div className="flex justify-end">
        <Link href="/admin/forgot-password" className="text-sm font-medium text-teal-700 hover:text-teal-800">
          Forgot password?
        </Link>
      </div>
      <Submit pending={pending} label="Sign in" pendingLabel="Signing in..." />
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordResetAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Notice state={state} />
      <Field id="email" label="Email" required>
        <Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
      </Field>
      <Submit pending={pending} label="Send reset link" pendingLabel="Sending..." />
    </form>
  );
}

export function UpdatePasswordForm({ submitLabel = "Update password" }: { submitLabel?: string }) {
  const [state, action, pending] = useActionState(updatePasswordAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Notice state={state} />
      <Field id="password" label="New password" required hint="At least 10 characters, with a letter and a number.">
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={200}
          aria-describedby="password-hint"
        />
      </Field>
      <Field id="confirm" label="Confirm new password" required>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required maxLength={200} />
      </Field>
      <Submit pending={pending} label={submitLabel} pendingLabel="Saving..." />
    </form>
  );
}
