import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard, AuthSwitch } from "@/components/auth-card";
import { LoginForm } from "@/components/auth-forms";
import { Alert } from "@/components/ui";
import { getCurrentUser, homeFor } from "@/lib/auth/current-user";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ scripts?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  return (
    <AuthCard title="Welcome back" subtitle="Log in to Smart Waste Watch">
      {(await searchParams).scripts === "off" && (
        <div className="mb-4">
          <Alert kind="error">The page had not finished loading, so nothing was sent. Reload it and try again. If this keeps happening, open the site from its usual address.</Alert>
        </div>
      )}
      <Suspense><LoginForm /></Suspense>
      <AuthSwitch question="new here?" href="/register">Create a citizen account</AuthSwitch>
    </AuthCard>
  );
}
