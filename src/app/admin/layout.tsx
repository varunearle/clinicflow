import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ClinicFlow Admin",
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="bg-surface min-h-dvh">{children}</div>;
}
