import { AppShell } from "@/components/app-shell";
import { requirePageUser } from "@/lib/auth/current-user";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  return <AppShell user={user}>{children}</AppShell>;
}
