import Link from "next/link";
import { Leaf } from "lucide-react";
import { Canvas } from "@/components/canopy";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="on-dark flex flex-1 items-center justify-center px-4 py-16">
      <Canvas dark />
      <div className="card enter pad flex w-full max-w-md flex-col items-center text-center">
        <Leaf aria-hidden size={48} strokeWidth={1.25} className="sway text-brand" />
        <h1 className="page-title mt-4">Page not found</h1>
        <p className="mt-2 text-sm text-muted">It may have been moved, or it belongs to another account.</p>
        <Link href="/" className="btn-primary mt-4">Go to the start page</Link>
      </div>
    </main>
  );
}
