import Link from "next/link";
import { Canvas } from "@/components/canopy";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="on-dark relative flex min-h-screen flex-col">
      <Canvas opening />
      {/* The logo is on the card. */}
      <main id="main" className="flex flex-1 items-center justify-center px-4 pt-[calc(24px+env(safe-area-inset-top))] pb-8">
        <div className="enter w-full max-w-md">{children}</div>
      </main>
      <footer className="pb-6 text-center text-xs text-muted">
        <Link href="/privacy" className="hover:underline">Privacy notice</Link>
      </footer>
    </div>
  );
}
