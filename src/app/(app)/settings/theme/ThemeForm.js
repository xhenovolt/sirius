"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { schoolThemeCss, SIDEBARS } from "@/lib/appearance";
import { OptionPicker, PalettePicker } from "@/components/theme/LookPicker";

export default function ThemeForm({ theme }) {
  const router = useRouter();
  const [saved, setSaved] = useState(theme);
  const [draft, setDraft] = useState(theme);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const changed = draft.palette !== saved.palette || draft.sidebar !== saved.sidebar;

  function choose(part) {
    setMessage("");
    setDraft((current) => ({ ...current, ...part }));
  }

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/settings/theme", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
      const result = await response.json();
      if (!response.ok) { setMessage(result.error || "Unable to save the theme."); return; }
      setSaved(result.theme);
      setMessage("Theme saved. Others see it the next time they open a page.");
      router.refresh();
    } catch {
      setMessage("Unable to save the theme. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel theme-panel">
      {/* The whole page shows the choice before it is saved. */}
      {changed && <style dangerouslySetInnerHTML={{ __html: schoolThemeCss(draft) }} />}
      <PalettePicker value={draft.palette} onChange={(palette) => choose({ palette })} disabled={busy} />
      <OptionPicker legend="Sidebar" name="sidebar" options={SIDEBARS} value={draft.sidebar} onChange={(sidebar) => choose({ sidebar })} disabled={busy} />
      <div>
        <button type="button" className="button button-primary" onClick={save} disabled={busy || !changed}>{busy ? "Saving..." : "Save theme"}</button>
        <p className="auth-note" role="status" style={{ marginTop: 10 }}>{message || (changed ? "You are previewing this theme. Save to apply it for everyone." : "")}</p>
      </div>
    </section>
  );
}
