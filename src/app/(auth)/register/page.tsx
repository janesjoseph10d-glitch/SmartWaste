import { AuthCard, AuthSwitch } from "@/components/auth-card";
import { RegisterForm } from "@/components/auth-forms";

export const metadata = { title: "Sign in" };

export default function RegisterPage() {
  return (
    <AuthCard title="Sign in" subtitle="Create a citizen account here. Worker and staff accounts are created by the corporation administrator.">
      <RegisterForm />
      <AuthSwitch question="already have an account?" href="/login">Log in</AuthSwitch>
    </AuthCard>
  );
}
