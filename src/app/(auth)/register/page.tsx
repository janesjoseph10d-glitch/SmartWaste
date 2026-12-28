import Link from "next/link";
import { RegisterForm } from "@/components/auth-forms";

export const metadata = { title: "Register" };

export default function RegisterPage() {
  return (
    <div className="card p-5 sm:p-6">
      <h1 className="page-title">Create a citizen account</h1>
      <p className="mt-1 mb-6 text-sm text-muted">Worker and staff accounts are created by the corporation administrator.</p>
      <RegisterForm />
      <p className="mt-6 text-center text-sm text-muted">
        Already registered? <Link href="/login" className="font-medium text-brand hover:underline">Sign in</Link>
      </p>
    </div>
  );
}
