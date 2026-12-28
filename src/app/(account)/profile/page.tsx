import { PasswordForm, ProfileForm } from "@/components/account-forms";
import { AvatarForm } from "@/components/avatar-form";
import { Sprig } from "@/components/leaf-art";
import { requirePageUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requirePageUser();
  const wards = await prisma.ward.findMany({ where: { OR: [{ isActive: true }, { id: user.wardId ?? 0 }] }, orderBy: { wardCode: "asc" }, select: { id: true, wardName: true, wardCode: true } });
  return (
    <div className="mx-auto max-w-xl space-y-(--gap)">
      <header className="panel-brand relative overflow-hidden pad">
        <Sprig className="pointer-events-none absolute -right-8 -top-12 w-48 rotate-[205deg] opacity-45 sway" />
        <div className="relative space-y-4">
        <AvatarForm name={user.name} url={user.avatarUrl} />
        <div className="min-w-0">
          <h1 className="page-title break-words">{user.name}</h1>
          <p className="mt-1 truncate text-sm text-muted">{user.email}</p>
        </div>
        </div>
      </header>
      <section className="card pad">
        <h2 className="section-title mb-4">Your details</h2>
        <ProfileForm user={{ name: user.name, phone: user.phone, wardId: user.wardId }} wards={wards} canChooseWard={user.role === "CITIZEN"} />
      </section>
      <section className="card pad">
        <h2 className="section-title mb-4">Change password</h2>
        <PasswordForm />
      </section>
    </div>
  );
}
