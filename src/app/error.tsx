"use client";

import { buttonClasses } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // The error details are deliberately not shown to users.
  return (
    <main className="bg-surface grid min-h-dvh place-items-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-3xl font-semibold">Something went wrong</h1>
        <p className="text-muted mt-3">We could not load this page. Please try again in a moment.</p>
        <button type="button" onClick={reset} className={buttonClasses("primary", "md", "mt-6")}>
          Try again
        </button>
      </div>
    </main>
  );
}
