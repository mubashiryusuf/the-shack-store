import type { Metadata } from "next";
import { NotFoundContent } from "@/components/layout/not-found-content";
import { Logo } from "@/components/layout/logo";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <div className="theme-store flex min-h-dvh flex-1 flex-col font-sans">
      <header className="px-5 py-4 text-white sm:px-8">
        <Logo storeName="The Shack" />
      </header>
      <main className="flex flex-1 flex-col">
        <NotFoundContent />
      </main>
    </div>
  );
}
