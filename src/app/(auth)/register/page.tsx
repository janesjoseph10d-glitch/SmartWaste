import Link from "next/link";
import { RegisterForm } from "@/components/auth-forms";

export const metadata = { title: "Sign in" };

export default function RegisterPage() {
  return (
    <div className="card p-5 sm:p-6">
      <h1 className="page-title">Sign in</h1>
      <p className="mt-1 mb-6 text-sm text-muted">Create a citizen account here. Worker and staff accounts are created by the corporation administrator.</p>
      <RegisterForm />
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account? <Link href="/login" className="font-medium text-brand hover:underline">Log in</Link>
      </p>
    </div>
  );
}
