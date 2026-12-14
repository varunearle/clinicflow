import type { ReactNode } from "react";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
      <h1 className="text-4xl font-semibold">{title}</h1>
      <p className="text-muted mt-2 text-sm">Last updated: {updated}</p>
      <p className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        Draft for review. This text is a starting point and has not been reviewed by a lawyer. The clinic should have it reviewed against
        applicable law (including India&apos;s Digital Personal Data Protection Act, 2023) before relying on it.
      </p>
      <div className="text-navy-800 mt-8 space-y-6 leading-relaxed [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-2">
        {children}
      </div>
    </div>
  );
}
