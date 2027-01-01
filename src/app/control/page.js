"use client";

/**
 * /control entry — first-time setup (zero users) or sign-in. On success →
 * /control/dashboard. This screen belongs to the Xhenvolt security domain;
 * school credentials do not work here by design.
 */
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PasswordField from "@/components/auth/PasswordField";
import { Loader2 } from "@/components/control/icons";

export default function ControlEntry() {
  const router = useRouter();
  const [mode, setMode] = useState("loading");
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm_password: "", bootstrap_secret: "" });
  const [bootReq, setBootReq] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch("/api/control-center/auth", { cache: "no-store" }).then((r) => r.json()).then((j) => {
      if (j.authenticated) router.replace("/control/dashboard");
      else { setMode(j.setup_required ? "setup" : "login"); setBootReq(!!j.bootstrap_secret_required); }
    }).catch(() => setMode("login"));
  }, [router]);

  const submit = useCallback(async (event) => {
    event.preventDefault();
    setBusy(true); setError(null);
    try {
      const r = await fetch("/api/control-center/auth", {
        method: mode === "setup" ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const j = await r.json();
      if (!r.ok) { setError(j.error || "Failed"); return; }
      router.replace("/control/dashboard");
    } catch {
      setError("Unable to reach the Control Center. Check your connection and try again.");
    } finally { setBusy(false); }
  }, [mode, form, router]);

  if (mode === "loading") {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-7 h-7 animate-spin text-indigo-400" /></div>;
  }

  const setup = mode === "setup";
  const input = "mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm font-normal text-slate-100 outline-none focus:border-transparent focus:ring-2 focus:ring-indigo-500";
  const label = "block text-xs font-semibold text-slate-400";
  const bind = (key) => ({ value: form[key], onChange: (event) => setForm({ ...form, [key]: event.target.value }), required: true, className: input });
  return (
    <div data-surface="sidebar" className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10">
      <div className="text-center">
        <span data-mark="" aria-hidden="true" className="mx-auto grid h-12 w-12 place-items-center rounded-2xl text-xl font-extrabold">S</span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-100">{setup ? "Welcome to the Control Center" : "Sirius Control Center"}</h1>
        <p className="mt-1 text-sm text-slate-400">{setup ? "Create the first Xhenvolt super admin account." : "For Xhenvolt staff. School accounts do not work here."}</p>
      </div>
      {/* The card keeps the console's normal colours on the coloured page. */}
      <div data-card="" className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 text-slate-100 shadow-xl">
        <form onSubmit={submit} className="space-y-4">
          {setup && <label className={label}>Full name<input {...bind("name")} autoComplete="name" autoFocus /></label>}
          <label className={label}>Email<input {...bind("email")} type="email" autoComplete="username" autoFocus={!setup} /></label>
          <label className={label}>Password<PasswordField {...bind("password")} autoComplete={setup ? "new-password" : "current-password"} /></label>
          {setup && <label className={label}>Confirm password<PasswordField {...bind("confirm_password")} autoComplete="new-password" /></label>}
          {setup && bootReq && (
            <label className={label}>Bootstrap secret<PasswordField {...bind("bootstrap_secret")} autoComplete="off" />
              <span className="mt-1 block font-normal text-slate-500">This deployment needs CONTROL_BOOTSTRAP_SECRET to create the first operator.</span>
            </label>
          )}
          {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
          <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}{setup ? "Create super admin" : "Sign in"}
          </button>
          {setup && <p className="text-xs text-slate-500">Other operators are added later from inside the Control Center.</p>}
        </form>
      </div>
    </div>
  );
}
