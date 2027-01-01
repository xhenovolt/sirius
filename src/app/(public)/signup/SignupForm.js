"use client";

import Link from "next/link";
import PasswordField from "@/components/auth/PasswordField";
import { useState } from "react";
import { useSchoolPasswordPolicy } from "@/components/SchoolPasswordPolicy";
import { describeSchoolPasswordPolicy } from "@/lib/passwordPolicyRules";

export default function SignupForm() {
  const { policy, loadError } = useSchoolPasswordPolicy();
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const response = await fetch("/api/auth/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) setError(result.error || "Unable to create the account.");
      else setDone(true);
    } catch {
      setError("Unable to reach the sign-up service. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <><h1>Create account</h1>{done ? <><p className="intro-copy">Your account is ready.</p><Link className="button button-primary" href="/login">Continue to sign in</Link></> : <form onSubmit={submit}><label>School name<input name="schoolName" required autoComplete="organization" /></label><label>Your name<input name="displayName" required autoComplete="name" /></label><label>Email<input name="email" type="email" required autoComplete="email" /></label><label>Uganda mobile number<input name="phone" placeholder="07XXXXXXXX" required autoComplete="tel" /></label><label>Password<PasswordField name="password" minLength={policy.minLength} required autoComplete="new-password" /></label><p className="auth-note">{describeSchoolPasswordPolicy(policy)}</p>{loadError && <p className="auth-note">{loadError}</p>}{error && <p className="auth-error" role="alert">{error}</p>}<button className="button button-primary" type="submit" disabled={busy}>{busy ? "Creating account..." : "Create account"}</button><p className="auth-switch">Already registered? <Link href="/login">Sign in</Link></p></form>}</>;
}
