"use client";

import { useState } from "react";

/** Shown on every page while a Xhenvolt super admin is working inside the school. */
export default function AccessBanner({ operator, schoolName }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function leave() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/control-center/school-access", { method: "DELETE" });
      if (!response.ok) throw new Error();
      window.location.href = "/control/schools";
    } catch {
      setError("Unable to leave. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="shell-access" role="status">
      <span><strong>Xhenvolt access.</strong> {operator}, you are inside {schoolName}. Changes affect its live records and are logged under your name.</span>
      {error && <span>{error}</span>}
      <button type="button" onClick={leave} disabled={busy}>{busy ? "Leaving…" : "Back to Control Center"}</button>
    </div>
  );
}
