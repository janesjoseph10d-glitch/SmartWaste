import Link from "next/link";
import { Canvas, Sprig } from "@/components/leaf-art";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 items-center justify-center px-4 py-16">
      <Canvas dark />
      <div className="card enter pad flex w-full max-w-md flex-col items-center text-center">
        <span className="flex h-24 w-24 items-end justify-center overflow-hidden rounded-full bg-mint">
          <Sprig className="w-16 translate-y-1" />
        </span>
        <h1 className="page-title mt-4">Page not found</h1>
        <p className="mt-2 text-sm text-muted">It may have been moved, or it belongs to another account.</p>
        <Link href="/" className="btn-primary mt-4">Go to the start page</Link>
      </div>
    </main>
  );
}
