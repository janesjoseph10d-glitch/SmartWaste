import { Suspense } from "react";
import { ResetForm } from "@/components/auth-forms";

export const metadata = { title: "Set a new password" };

export default function ResetPage() {
  return (
    <div className="card p-5 sm:p-6">
      <h1 className="page-title">Set a new password</h1>
      <div className="mt-6"><Suspense><ResetForm /></Suspense></div>
    </div>
  );
}
