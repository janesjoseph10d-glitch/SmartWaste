import Link from "next/link";
import { ForgotForm } from "@/components/auth-forms";

export const metadata = { title: "Forgot password" };

export default function ForgotPage() {
  return (
    <div className="card p-5 sm:p-6">
      <h1 className="page-title">Reset your password</h1>
      <p className="mt-1 mb-6 text-sm text-muted">Enter your account email. If it exists, we will send a link that is valid for 30 minutes.</p>
      <ForgotForm />
      <p className="mt-6 text-center text-sm"><Link href="/login" className="font-medium text-brand hover:underline">Back to sign in</Link></p>
    </div>
  );
}
