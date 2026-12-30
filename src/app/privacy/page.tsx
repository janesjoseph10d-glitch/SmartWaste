import Link from "next/link";
import { Logo } from "@/components/app-shell";
import { TopBar } from "@/components/top-bar";
import { Canvas } from "@/components/canopy";
import { LinkSpinner } from "@/components/button";

export const metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  return (
    <div className="on-dark min-h-screen">
      <Canvas />
      <TopBar>
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4"><Logo onBrand /></div>
      </TopBar>
      <main id="main" className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="page-title">Privacy notice</h1>
        <div className="card mt-6 space-y-6 p-5 text-base leading-[1.65] sm:p-6">
          <section>
            <h2 className="section-title">What we collect and why</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li><strong>Account details</strong> (name, email, optional phone) — to sign you in and send status updates.</li>
              <li><strong>Photos</strong> you upload — as evidence of the waste and of completed cleanup.</li>
              <li><strong>Profile picture</strong> (optional) — shown only to you and corporation staff. You can remove it at any time.</li>
              <li><strong>Location</strong> (GPS or a map pin you place) — so staff can find and clean the site. The browser asks your permission before any GPS reading; you can always place a pin manually instead.</li>
              <li><strong>Maps</strong> — your browser fetches the map from OpenFreeMap, which sees the area you look at. Place searches and directions go through our server to Photon and to FOSSGIS: they get the text or the two points, but not who you are. We do not store your directions.</li>
            </ul>
          </section>
          <section>
            <h2 className="section-title">How it is protected</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Photos are stored privately and only shown to you, the assigned worker and corporation staff. Embedded photo metadata (including EXIF GPS tags) is removed on upload.</li>
              <li>Your name, email and phone are never shown on maps, exports or to sanitation workers.</li>
              <li>Passwords are stored only as salted bcrypt hashes. Sessions use secure, HttpOnly cookies.</li>
              <li>Staff actions on reports are recorded in an audit log.</li>
            </ul>
          </section>
          <section>
            <h2 className="section-title">AI analysis</h2>
            <p className="mt-2">Report photos may be analysed automatically to suggest a waste category. The suggestion is advisory and reviewed by staff. Photos are not used to train models without a documented lawful basis and notice.</p>
          </section>
          <section>
            <h2 className="section-title">Retention and your choices</h2>
            <p className="mt-2">Report records and photos are kept while they are needed for cleanup and service planning, per the retention period agreed with the deployment owner. You can ask the corporation office to deactivate your account and anonymise your personal details.</p>
          </section>
          <section>
            <h2 className="section-title">Contact</h2>
            <p className="mt-2">Questions: <a className="text-brand underline" href="mailto:support@smartwastewatch.example">support@smartwastewatch.example</a></p>
          </section>
        </div>
        <Link href="/" className="btn-secondary mt-10"><LinkSpinner />Back to home</Link>
      </main>
    </div>
  );
}
