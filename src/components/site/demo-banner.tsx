import { Info } from "lucide-react";

export function DemoBanner() {
  return (
    <div className="bg-amber-50 text-amber-950">
      <p className="mx-auto flex max-w-7xl items-start gap-2 px-4 py-2 text-xs leading-relaxed sm:items-center sm:px-6 sm:text-sm lg:px-8">
        <Info className="mt-0.5 size-4 shrink-0 sm:mt-0" aria-hidden="true" />
        <span>
          <strong className="font-semibold">Demonstration website.</strong> This clinic, its team profiles and photos are sample content.
          Enquiries submitted here are stored for demonstration only.
        </span>
      </p>
    </div>
  );
}
