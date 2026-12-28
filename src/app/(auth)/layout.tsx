import Link from "next/link";
import { Logo } from "@/components/app-shell";
import { Canvas, Meadow } from "@/components/leaf-art";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="on-dark relative flex min-h-screen flex-col">
      <Canvas dark />
      <Meadow tone="dark" className="absolute inset-x-0 bottom-0 -z-[5] h-40" />
      <header className="pt-2">
        <div className="mx-auto flex h-16 max-w-5xl items-center px-4"><Logo onBrand /></div>
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-4 pb-10 pt-4 sm:pt-8">
        <div className="enter w-full max-w-md [&>.card]:shadow-[var(--shadow-float)]">{children}</div>
      </main>
      <footer className="pb-6 text-center text-xs text-muted">
        <Link href="/privacy" className="hover:underline">Privacy notice</Link>
      </footer>
    </div>
  );
}
