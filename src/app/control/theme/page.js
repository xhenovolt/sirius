"use client";

/** /control/theme — the Control Center's own colours, for every operator. */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useControlAccess } from "@/components/control/ControlAccess";
import { Loader2 } from "@/components/control/icons";
import { OptionPicker, PalettePicker } from "@/components/theme/LookPicker";
import { SIDEBARS } from "@/lib/appearance";

export default function ConsoleThemePage() {
  const router = useRouter();
  const { can } = useControlAccess();
  const [look, setLook] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/control-center/appearance", { cache: "no-store" })
      .then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error); setLook(body.console); })
      .catch((error) => setMessage({ error: error.message || "Unable to load the theme." }));
  }, []);

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/control-center/appearance", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ console: look }) });
      const body = await response.json();
      if (!response.ok) { setMessage({ error: body.error }); return; }
      setLook(body.console);
      setMessage({ text: "Theme saved." });
      router.refresh();
    } catch { setMessage({ error: "Unable to save the theme. Check your connection and try again." }); }
    finally { setBusy(false); }
  }

  const locked = busy || !can("settings.edit");
  const choose = (part) => { setMessage(null); setLook((current) => ({ ...current, ...part })); };
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Theme</h1>
        <p className="mt-1 text-sm text-slate-400">The Control Center&apos;s colours, for every operator. Light, dark and high contrast stay each operator&apos;s own choice, at the top right. Schools choose their own theme in their settings.</p>
      </div>
      {!look && !message && <Loader2 className="h-5 w-5 animate-spin text-slate-400" />}
      {look && (
        <div className="space-y-7 rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <PalettePicker value={look.palette} onChange={(palette) => choose({ palette })} disabled={locked} />
          <OptionPicker legend="Sidebar" name="sidebar" options={SIDEBARS} value={look.sidebar} onChange={(sidebar) => choose({ sidebar })} disabled={locked} />
          {can("settings.edit") && <button type="button" onClick={save} disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50">{busy ? "Saving..." : "Save theme"}</button>}
        </div>
      )}
      {message && <p role="status" className={`text-sm ${message.error ? "text-rose-300" : "text-emerald-300"}`}>{message.error || message.text}</p>}
    </div>
  );
}
