import { Suspense } from "react";
import { AuthCard } from "@/components/auth-card";
import { ResetForm } from "@/components/auth-forms";

export const metadata = { title: "Set a new password" };

export default function ResetPage() {
  return (
    <AuthCard title="Set a new password">
      <Suspense><ResetForm /></Suspense>
    </AuthCard>
  );
}
