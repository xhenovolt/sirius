"use client";

/** /control/login-page — design the sign-in, sign-up and recovery pages, with a live preview. */
import { useEffect, useState } from "react";
import LoginShell from "@/components/auth/LoginShell";
import { useControlAccess } from "@/components/control/ControlAccess";
import { Loader2 } from "@/components/control/icons";
import { OptionPicker, PalettePicker } from "@/components/theme/LookPicker";
import { DEFAULT_LOGIN_DESIGN, LOGIN_LAYOUTS, LOGIN_SIDES } from "@/lib/appearance";
import { greetingFor, OCCASION_NAMES, ugandaToday } from "@/lib/greetings";

const card = "space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-5";
const input = "mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-normal text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500";
const label = "block text-xs font-semibold text-slate-400";
const plain = "rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50";

const TEXTS = [
  ["headline", "Sign-in headline", 80], ["subtext", "Sign-in text", 200],
  ["signupHeadline", "Sign-up headline", 80], ["signupSubtext", "Sign-up text", 200], ["footer", "Footer (empty: Sirius by Xhenvolt)", 200],
];

export default function LoginDesigner() {
  const { can } = useControlAccess();
  const [design, setDesign] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState("login");
  const [phone, setPhone] = useState(false);
  const [date, setDate] = useState(ugandaToday());

  useEffect(() => {
    fetch("/api/control-center/appearance", { cache: "no-store" })
      .then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error); setDesign(body.login); })
      .catch((error) => setMessage({ error: error.message || "Unable to load the design." }));
  }, []);

  const change = (part) => { setMessage(null); setDesign((current) => ({ ...current, ...part })); };
  const greetings = (part) => change({ greetings: { ...design.greetings, ...part } });
  const own = (index, part) => greetings({ custom: design.greetings.custom.map((item, i) => (i === index ? { ...item, ...part } : item)) });

  async function save() {
    if (design.greetings.custom.some((item) => !item.title.trim() || !item.from || !item.to || item.from > item.to)) {
      setMessage({ error: "Every message of your own needs a title, a first day, and a last day that is not earlier." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/control-center/appearance", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ login: design }) });
      const body = await response.json();
      if (!response.ok) { setMessage({ error: body.error }); return; }
      setDesign(body.login);
      setMessage({ text: "Saved. The login pages now use this design." });
    } catch { setMessage({ error: "Unable to save the design. Check your connection and try again." }); }
    finally { setBusy(false); }
  }

  if (!design) return message ? <p className="text-sm text-rose-300">{message.error}</p> : <Loader2 className="h-5 w-5 animate-spin text-slate-400" />;
  const locked = busy || !can("settings.edit");
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Login page</h1>
          <p className="mt-1 text-sm text-slate-400">How schools see the sign-in, sign-up and password recovery pages.</p>
        </div>
        {can("settings.edit") && (
          <div className="flex gap-2">
            <button type="button" className={plain} disabled={busy} onClick={() => change(DEFAULT_LOGIN_DESIGN)}>Start again</button>
            <button type="button" onClick={save} disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50">{busy ? "Saving..." : "Save"}</button>
          </div>
        )}
      </div>
      {message && <p role="status" className={`text-sm ${message.error ? "text-rose-300" : "text-emerald-300"}`}>{message.error || message.text}</p>}

      <section className={card} aria-label="Preview">
        <div className="flex flex-wrap items-end gap-3">
          <label className={label}>Page<select value={page} onChange={(event) => setPage(event.target.value)} className={input}><option value="login">Sign in</option><option value="signup">Sign up</option></select></label>
          <label className={label}>Screen<select value={phone ? "phone" : "computer"} onChange={(event) => setPhone(event.target.value === "phone")} className={input}><option value="computer">Computer</option><option value="phone">Phone</option></select></label>
          <label className={label}>See it on<input type="date" value={date} onChange={(event) => setDate(event.target.value || ugandaToday())} className={input} /></label>
        </div>
        <div inert className="overflow-hidden rounded-xl border border-slate-700" style={{ colorScheme: "light", zoom: 0.7, "--login-height": "760px", maxWidth: phone ? 400 : undefined, marginInline: "auto" }}>
          <LoginShell design={design} signup={page === "signup"} greeting={page === "login" ? greetingFor(date, design.greetings) : null} preview>
            <h1>{page === "signup" ? "Create account" : "Sign in"}</h1>
            <form>
              {page === "signup" && <label>School name<input readOnly /></label>}
              <label>Email<input readOnly /></label><label>Password<input readOnly /></label>
              <span className="button button-primary">{page === "signup" ? "Create account" : "Sign in"}</span>
            </form>
          </LoginShell>
        </div>
      </section>

      <section className={card}>
        <OptionPicker legend="Layout" name="layout" options={LOGIN_LAYOUTS} value={design.layout} onChange={(layout) => change({ layout })} disabled={locked} />
        {design.layout === "split" && <OptionPicker legend="Coloured side" name="side" options={LOGIN_SIDES} value={design.side} onChange={(side) => change({ side })} disabled={locked} />}
        <PalettePicker value={design.palette} onChange={(palette) => change({ palette })} disabled={locked} />
      </section>

      <fieldset disabled={locked} className={`${card} min-w-0`}>
        <h2 className="text-sm font-semibold">Words</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {TEXTS.map(([key, name, max]) => <label key={key} className={label}>{name}<input value={design[key]} maxLength={max} onChange={(event) => change({ [key]: event.target.value })} className={input} /></label>)}
        </div>
      </fieldset>

      <fieldset disabled={locked} className={`${card} min-w-0`}>
        <div>
          <h2 className="text-sm font-semibold">Greetings on the sign-in page</h2>
          <p className="mt-1 text-sm text-slate-400">Public holidays appear by themselves on the right day. Eid and Ramadan dates are expected dates and can be a day out.</p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={design.greetings.on} onChange={(event) => greetings({ on: event.target.checked })} /> Show holiday greetings</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={design.greetings.animate} onChange={(event) => greetings({ animate: event.target.checked })} /> Decorations (snow, confetti, flag)</label>
        </div>
        {design.greetings.on && (
          <div className="grid gap-2 text-sm sm:grid-cols-3">
            {OCCASION_NAMES.map(({ id, name }) => (
              <label key={id} className="flex items-center gap-2"><input type="checkbox" checked={!design.greetings.off.includes(id)}
                onChange={(event) => greetings({ off: event.target.checked ? design.greetings.off.filter((item) => item !== id) : [...design.greetings.off, id] })} /> {name}</label>
            ))}
          </div>
        )}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Your own messages</h3>
          <p className="text-sm text-slate-400">For example, the first week of term. These come before any holiday.</p>
          {design.greetings.custom.map((item, index) => (
            <div key={index} className="grid items-end gap-3 rounded-lg border border-slate-800 p-3 sm:grid-cols-[1fr_1.4fr_auto_auto_auto]">
              <label className={label}>Title<input value={item.title} maxLength={80} onChange={(event) => own(index, { title: event.target.value })} className={input} /></label>
              <label className={label}>Text<input value={item.text} maxLength={200} onChange={(event) => own(index, { text: event.target.value })} className={input} /></label>
              <label className={label}>First day<input type="date" value={item.from} onChange={(event) => own(index, { from: event.target.value })} className={input} /></label>
              <label className={label}>Last day<input type="date" value={item.to} onChange={(event) => own(index, { to: event.target.value })} className={input} /></label>
              <button type="button" className={plain} onClick={() => greetings({ custom: design.greetings.custom.filter((_, i) => i !== index) })}>Remove</button>
            </div>
          ))}
          <button type="button" className={plain} disabled={design.greetings.custom.length >= 20} onClick={() => greetings({ custom: [...design.greetings.custom, { title: "", text: "", from: ugandaToday(), to: ugandaToday() }] })}>Add a message</button>
        </div>
      </fieldset>
    </div>
  );
}
