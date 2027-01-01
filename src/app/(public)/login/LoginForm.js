"use client";

import { useState } from "react";
import Link from "next/link";
import PasswordField from "@/components/auth/PasswordField";

export default function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) setError(result.error || "Unable to sign in.");
      else window.location.href = "/";
    } catch {
      setError("Unable to reach the sign-in service. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <><h1>Sign in</h1><p className="intro-copy">Access your school records securely.</p><form onSubmit={submit}><label>Email<input name="email" type="email" required autoComplete="email" /></label><label>Password<PasswordField name="password" required autoComplete="current-password" /></label>{error && <p className="auth-error" role="alert">{error}</p>}<button className="button button-primary" type="submit" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button><p className="auth-note">You stay signed in for 7 days on this device. Your password does not expire.</p><p className="auth-switch"><Link href="/signup">Create an account</Link> · <Link href="/forgot-password">Forgot password?</Link></p></form></>;
}
