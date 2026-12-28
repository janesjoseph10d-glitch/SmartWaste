import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth-forms";
import { Alert } from "@/components/ui";
import { getCurrentUser, homeFor } from "@/lib/auth/current-user";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ scripts?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  return (
    <div className="card p-5 sm:p-6">
      <h1 className="page-title">Sign in</h1>
      <p className="mt-1 mb-6 text-sm text-muted">Citizens, sanitation workers and corporation staff sign in here.</p>
      {(await searchParams).scripts === "off" && (
        <div className="mb-4">
          <Alert kind="error">The page had not finished loading, so nothing was sent. Reload it and try again. If this keeps happening, open the site from its usual address.</Alert>
        </div>
      )}
      <Suspense><LoginForm /></Suspense>
      <p className="mt-6 text-center text-sm text-muted">
        New here? <Link href="/register" className="font-medium text-brand hover:underline">Create a citizen account</Link>
      </p>
    </div>
  );
}
