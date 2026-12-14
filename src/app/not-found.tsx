import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="bg-surface grid min-h-dvh place-items-center px-4">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold text-teal-700">404</p>
        <h1 className="mt-2 text-3xl font-semibold">Page not found</h1>
        <p className="text-muted mt-3">The page you are looking for does not exist or has moved.</p>
        <Link href="/" className={buttonClasses("primary", "md", "mt-6")}>
          Go to the home page
        </Link>
      </div>
    </main>
  );
}
