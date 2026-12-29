import { AuthCard, AuthSwitch } from "@/components/auth-card";
import { ForgotForm } from "@/components/auth-forms";

export const metadata = { title: "Forgot password" };

export default function ForgotPage() {
  return (
    <AuthCard title="Reset your password" subtitle="Enter your account email. If it exists, we will send a link that is valid for 30 minutes.">
      <ForgotForm />
      <AuthSwitch question="remembered it?" href="/login">Back to log in</AuthSwitch>
    </AuthCard>
  );
}
