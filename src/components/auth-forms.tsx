"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useWelcome, type SignedIn } from "@/components/auth-card";
import { FormMessage } from "@/components/form-message";
import { Alert } from "@/components/ui";
import { api, ApiError } from "@/lib/client/api";
import { passwordStrength } from "@/lib/client/password-strength";
import { Button, LinkSpinner, NopeButton } from "@/components/button";

type Fields = Record<string, string>;
type Login = Omit<SignedIn, "to"> & { redirectTo: string };

/** Field whose label sits inside it and moves up when there is something to read. Passwords get an eye to show them. */
function Field({ id, label, type = "text", error, hint, meter, onChange, ...rest }: { id: string; label: string; error?: string; hint?: string; meter?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  const input = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useState(false);
  const [strength, setStrength] = useState(0);
  const secret = type === "password";
  function reveal() {
    setShown(!shown);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      input.current?.animate([{ filter: "blur(7px)", opacity: 0.25 }, { filter: "blur(0)", opacity: 1 }], { duration: 320, easing: "ease-out" });
  }
  return (
    <div>
      <div className="float">
        {/* The blank placeholder lets the styles tell an empty field from a filled one. */}
        <input ref={input} id={id} name={id} type={secret && shown ? "text" : type} placeholder=" " className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          {...(secret && { autoCapitalize: "none", autoCorrect: "off", spellCheck: false })}
          onChange={(e) => {
            if (meter) setStrength(passwordStrength(e.target.value));
            onChange?.(e);
          }}
          {...rest}
        />
        <label htmlFor={id}>{label}</label>
        {secret && (
          // Pressing it leaves the cursor in the field.
          <button type="button" className="float-eye" aria-label={`Show ${label.toLowerCase()}`} aria-pressed={shown} aria-controls={id} onMouseDown={(e) => e.preventDefault()} onClick={reveal}>
            {shown ? <Eye aria-hidden size={20} strokeWidth={1.75} /> : <EyeOff aria-hidden size={20} strokeWidth={1.75} />}
          </button>
        )}
      </div>
      {meter && <div aria-hidden className="meter">{[1, 2, 3, 4].map((n) => <span key={n} className={strength >= n ? "is-on" : ""} />)}</div>}
      {error ? <p id={`${id}-err`} className="field-error">{error}</p> : hint ? <p id={`${id}-hint`} className="hint">{hint}</p> : null}
    </div>
  );
}

function useSubmit() {
  // A transition stays pending until the router.push/refresh inside it has rendered, so loaders do too.
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Fields>({});
  // NopeButton shakes each time this goes up. `sent`: the server refused it, not the page's own checks.
  const [failures, setFailures] = useState(0);
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  function run(fn: () => Promise<void>) {
    startTransition(() => attempt(fn));
  }
  async function attempt(fn: () => Promise<void>) {
    setError(null);
    setFields({});
    try {
      await fn();
      setDone(true);
    } catch (e) {
      setSent(true);
      setFailures((n) => n + 1);
      if (e instanceof ApiError) {
        setError(e.message);
        setFields(e.fields);
      } else setError("Something went wrong. Please try again.");
    }
  }
  /** Turned down before sending: the page's own checks found something to correct. */
  function reject(found: Fields) {
    setError(null);
    setFields(found);
    setSent(false);
    setFailures((n) => n + 1);
  }
  return { busy, error, fields, run, reject, button: { failures, sent, loading: busy, done } };
}

export function LoginForm() {
  const welcome = useWelcome();
  const next = useSearchParams().get("next");
  const { busy, error, fields, run, button } = useSubmit();
  return (
    <form
      noValidate method="post"
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        run(async () => {
          const res = await api<Login>("/api/v1/auth/login", {
            method: "POST",
            json: { email: fd.get("email"), password: fd.get("password") },
          });
          const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
          // Honour ?next= only for pages this role can open: its own portal, or the shared account pages.
          const allowed = safeNext && (safeNext.startsWith(res.redirectTo) || safeNext.split("?")[0] === "/profile");
          welcome({ ...res, to: allowed ? safeNext : res.redirectTo });
        });
      }}
    >
      {error && <FormMessage kind="error">{error}</FormMessage>}
      <Field id="email" label="Email" type="email" autoComplete="email" required error={fields.email} />
      <Field id="password" label="Password" type="password" autoComplete="current-password" required error={fields.password} meter />
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm font-medium text-brand hover:underline">Forgot password?</Link>
      </div>
      <NopeButton {...button}>{button.done ? "Logged in" : busy ? "Logging in…" : "Log in"}</NopeButton>
    </form>
  );
}

export function RegisterForm() {
  const welcome = useWelcome();
  const { busy, error, fields, run, reject, button } = useSubmit();
  return (
    <form
      noValidate method="post"
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const v = Object.fromEntries(fd.entries()) as Record<string, string>;
        const clientErrors: Fields = {};
        if (v.name.trim().length < 2) clientErrors.name = "Enter your name.";
        if (!/^\S+@\S+\.\S+$/.test(v.email)) clientErrors.email = "Enter a valid email address.";
        if (v.phone && !/^\+?[0-9 ]{10,15}$/.test(v.phone)) clientErrors.phone = "Enter a valid phone number (10–15 digits).";
        if (v.password.length < 8 || !/[A-Za-z]/.test(v.password) || !/[0-9]/.test(v.password))
          clientErrors.password = "Use at least 8 characters with a letter and a number.";
        if (v.password !== v.confirm) clientErrors.confirm = "Passwords do not match.";
        if (!fd.get("consent")) clientErrors.consent = "Please accept the privacy notice to continue.";
        if (Object.keys(clientErrors).length) return reject(clientErrors);
        run(async () => {
          await api("/api/v1/auth/register", { method: "POST", json: { name: v.name, email: v.email, phone: v.phone, password: v.password } });
          const res = await api<Login>("/api/v1/auth/login", { method: "POST", json: { email: v.email, password: v.password } });
          welcome({ ...res, to: res.redirectTo, isNew: true });
        });
      }}
    >
      {error && <FormMessage kind="error">{error}</FormMessage>}
      <Field id="name" label="Full name" autoComplete="name" required error={fields.name} />
      <Field id="email" label="Email" type="email" autoComplete="email" required error={fields.email} />
      <Field id="phone" label="Phone (optional)" type="tel" autoComplete="tel" error={fields.phone} hint="Only visible to corporation staff." />
      <Field id="password" label="Password" type="password" autoComplete="new-password" required error={fields.password} hint="At least 8 characters, with a letter and a number." meter />
      <Field id="confirm" label="Confirm password" type="password" autoComplete="new-password" required error={fields.confirm} />
      <div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="consent" className="mt-1 h-4 w-4 accent-[var(--brand)]" aria-invalid={!!fields.consent} />
          <span>I have read the <Link href="/privacy" target="_blank" className="font-medium text-brand underline">privacy notice</Link> on how photos and location are used.</span>
        </label>
        {fields.consent && <p className="field-error">{fields.consent}</p>}
      </div>
      <NopeButton {...button}>{button.done ? "Signed in" : busy ? "Signing in…" : "Sign in"}</NopeButton>
    </form>
  );
}

export function ForgotForm() {
  const { busy, error, fields, run } = useSubmit();
  const [done, setDone] = useState<string | null>(null);
  if (done) return <Alert kind="success">{done}</Alert>;
  return (
    <form
      noValidate method="post"
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const email = new FormData(e.currentTarget).get("email");
        run(async () => {
          const res = await api<{ message: string }>("/api/v1/auth/forgot-password", { method: "POST", json: { email } });
          setDone(res.message);
        });
      }}
    >
      {error && <FormMessage kind="error">{error}</FormMessage>}
      <Field id="email" label="Email" type="email" autoComplete="email" required error={fields.email} />
      <Button className="btn-primary w-full py-3" loading={busy}>{busy ? "Sending…" : "Send reset link"}</Button>
    </form>
  );
}

export function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const { busy, error, fields, run, reject } = useSubmit();
  const [done, setDone] = useState(false);
  if (!token)
    return (
      <div className="space-y-4">
        <Alert kind="error">This reset link is incomplete. Request a new one.</Alert>
        <Link href="/forgot-password" className="btn-primary w-full"><LinkSpinner />Request a new link</Link>
      </div>
    );
  if (done)
    return (
      <div className="space-y-4">
        <Alert kind="success">Password updated. You can now log in.</Alert>
        <Link href="/login" className="btn-primary w-full"><LinkSpinner />Go to log in</Link>
      </div>
    );
  return (
    <form
      noValidate method="post"
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const password = String(fd.get("password"));
        if (password !== fd.get("confirm")) return reject({ confirm: "Passwords do not match." });
        run(async () => {
          await api("/api/v1/auth/reset-password", { method: "POST", json: { token, password } });
          setDone(true);
        });
      }}
    >
      {error && <FormMessage kind="error">{error}</FormMessage>}
      <Field id="password" label="New password" type="password" autoComplete="new-password" required error={fields.password} hint="At least 8 characters, with a letter and a number." meter />
      <Field id="confirm" label="Confirm new password" type="password" autoComplete="new-password" required error={fields.confirm} />
      <Button className="btn-primary w-full py-3" loading={busy}>{busy ? "Saving…" : "Set new password"}</Button>
      <p className="text-center text-sm text-muted">
        Link expired? <Link href="/forgot-password" className="font-medium text-brand hover:underline">Request a new one</Link>
      </p>
    </form>
  );
}
