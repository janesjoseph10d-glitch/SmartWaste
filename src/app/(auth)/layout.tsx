import Link from "next/link";
import { Logo } from "@/components/app-shell";
import { Canvas } from "@/components/canopy";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="on-dark relative flex min-h-screen flex-col">
      <Canvas dark opening />
      <header className="pt-2">
        <div className="mx-auto flex h-16 max-w-5xl items-center px-4"><Logo onBrand /></div>
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-4 pb-10 pt-4 sm:pt-8">
        <div className="enter w-full max-w-md">{children}</div>
      </main>
      <footer className="pb-6 text-center text-xs text-muted">
        <Link href="/privacy" className="hover:underline">Privacy notice</Link>
      </footer>
    </div>
  );
}
