"use client";

/** /control/sql — run SQL on the Sirius database without opening TiDB. Super admin only. */
import { useEffect, useMemo, useRef, useState } from "react";
import { splitSql } from "@/lib/control/sql-split";
import { csvFrom } from "@/lib/control/csv";
import { Database, Loader2, Search, X } from "@/components/control/icons";

const API = "/api/control-center/sql";
const card = "rounded-2xl border border-slate-800 bg-slate-900 p-4";
const field = "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500";
const plain = "rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-50";

function download(result, number) {
  const url = URL.createObjectURL(new Blob(["\ufeff", csvFrom(result.columns, result.rows)], { type: "text/csv;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: `sirius-query-${number}.csv` });
  link.click();
  URL.revokeObjectURL(url);
}

function ResultTable({ result, number, sql }) {
  return (
    <section className={`${card} space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <code className="min-w-0 flex-1 truncate text-xs text-slate-400" title={sql}>{number}. {sql}</code>
        {result.columns && result.rows.length > 0 && <button type="button" className={plain} onClick={() => download(result, number)}>Download CSV</button>}
      </div>
      {!result.columns ? <p className="text-sm text-emerald-300">Done. {result.changed} {result.changed === 1 ? "row" : "rows"} changed.</p>
        : result.rows.length === 0 ? <p className="text-sm text-slate-400">No rows found.</p> : (
          <>
            <div className="max-h-[32rem] overflow-auto rounded-lg border border-slate-800" tabIndex={0} role="region" aria-label={`Result ${number}`}>
              <table className="min-w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-900">
                  <tr>{result.columns.map((name, i) => <th key={i} className="whitespace-nowrap border-b border-slate-700 px-3 py-2 font-semibold text-slate-300">{name}</th>)}</tr>
                </thead>
                <tbody>
                  {result.rows.map((row, i) => (
                    <tr key={i} className="border-b border-slate-800 last:border-0">
                      {row.map((cell, j) => <td key={j} className="max-w-sm truncate px-3 py-1.5 font-mono text-slate-200" title={cell ?? "NULL"}>{cell === null ? <span className="italic text-slate-500">NULL</span> : cell}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500">{result.more ? `Showing the first ${result.rows.length} rows. Add a WHERE or LIMIT to see others.` : `${result.rows.length} ${result.rows.length === 1 ? "row" : "rows"}.`}</p>
          </>
        )}
    </section>
  );
}

export default function SqlPage() {
  const [sql, setSql] = useState("");
  const [tables, setTables] = useState(null);
  const [tableError, setTableError] = useState("");
  const [find, setFind] = useState("");
  const [review, setReview] = useState(null);
  const [password, setPassword] = useState("");
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const editor = useRef(null);

  async function loadTables() {
    try {
      const response = await fetch(API, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setTables(body.tables);
      setTableError("");
    } catch (loadError) { setTableError(loadError.message || "Unable to load the table list."); }
  }
  useEffect(() => { loadTables(); }, []);

  const shown = useMemo(() => (tables || []).filter((table) => table.name.toLowerCase().includes(find.trim().toLowerCase())), [tables, find]);
  const risky = review?.statements.filter((statement) => statement.risk).length || 0;

  async function send(text, statements, extra = {}) {
    setBusy(true);
    setError("");
    setDone(null);
    try {
      const response = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sql: text, ...extra }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) { setError(body.error || "Unable to run the SQL."); return; }
      setDone({ ...body.result, statements });
      setReview(null);
      setWord("");
      if (statements.some((statement) => !statement.reads)) loadTables();
    } catch {
      setError("The connection was lost. The SQL may still have run, so check your data before trying again.");
    } finally {
      setBusy(false);
      setPassword("");
    }
  }

  function start(text = sql) {
    setError("");
    setReview(null);
    setWord("");
    const split = splitSql(text);
    if (!split.ok) { setError(split.error); return; }
    if (!split.statements.length) { setError("There is no SQL to run."); return; }
    if (split.statements.every((statement) => statement.reads)) send(text, split.statements);
    else { setDone(null); setReview({ ...split, sql: text }); }
  }

  function openTable(name) {
    const text = `SELECT * FROM \`${name.replaceAll("`", "``")}\` LIMIT 100;`;
    // Never throw away SQL that is still being written.
    setSql((current) => (!current.trim() || /^SELECT \* FROM `[^`]+` LIMIT 100;$/.test(current.trim()) ? text : `${current.trimEnd()}\n\n${text}`));
    editor.current?.focus();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-indigo-500/15 p-2"><Database className="h-6 w-6 text-indigo-300" /></div>
        <div>
          <h1 className="text-xl font-bold">SQL</h1>
          <p className="mt-1 text-sm text-slate-400">Run SQL on the live Sirius database without opening TiDB. Only super admins see this page.</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="min-w-0 space-y-5">
          <section className={`${card} space-y-3`}>
            <label htmlFor="sql" className="text-sm font-semibold">SQL to run</label>
            <textarea
              id="sql" ref={editor} value={sql} rows={10} spellCheck={false} disabled={busy || Boolean(review)}
              onChange={(event) => setSql(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); start(); } }}
              placeholder="SELECT school_name, status FROM schools;" className={`${field} font-mono`}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">Every run is kept in the audit log, so do not paste passwords or keys. Ctrl + Enter also runs.</p>
              <button type="button" onClick={() => start()} disabled={busy || Boolean(review) || !sql.trim()} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50">
                {busy && !review && <Loader2 className="h-4 w-4 animate-spin" />} Run
              </button>
            </div>
          </section>

          {review && (
            <section className={`${card} space-y-4 border-amber-500`} aria-label="Confirm changes">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">Check before running</h2>
                  <p className="mt-1 text-sm text-slate-400">
                    This changes the live database of every school and cannot be undone here.
                    {review.atomic ? " If one statement fails, none of them are kept." : review.statements.length > 1 ? " If one statement fails, the ones before it stay applied." : ""}
                  </p>
                </div>
                <button type="button" onClick={() => setReview(null)} disabled={busy} aria-label="Cancel" className="rounded p-1 text-slate-400 hover:bg-slate-800"><X className="h-4 w-4" /></button>
              </div>
              <ol className="max-h-80 space-y-2 overflow-auto">
                {review.statements.map((statement, i) => (
                  <li key={i} className={`rounded-lg border p-2 ${statement.risk ? "border-rose-500 bg-rose-500/10" : "border-slate-800 bg-slate-950"}`}>
                    <p className="text-xs text-slate-500">{i + 1}{statement.risk && <span className="ml-2 font-semibold text-rose-300">{statement.risk}</span>}</p>
                    <pre className="whitespace-pre-wrap break-words text-xs text-slate-200">{statement.sql}</pre>
                  </li>
                ))}
              </ol>
              <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); send(review.sql, review.statements, { password, confirm: word }); }}>
                <label className="block text-xs text-slate-400">Your Control Center password
                  <input type="password" autoComplete="current-password" autoFocus value={password} onChange={(event) => setPassword(event.target.value)} className={`${field} mt-1`} />
                </label>
                {risky > 0 && <label className="block text-xs text-slate-400">Type RUN to confirm
                  <input value={word} autoComplete="off" onChange={(event) => setWord(event.target.value)} className={`${field} mt-1`} />
                </label>}
                <button type="submit" disabled={busy || !password || (risky > 0 && word !== "RUN")} className="inline-flex items-center gap-2 rounded-lg bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-600 disabled:opacity-50">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />} Run on live database
                </button>
              </form>
            </section>
          )}

          {error && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}

          {done && (
            <div className="space-y-4" role="status">
              {done.failure ? (
                <div className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-300">
                  <p className="font-semibold">Stopped at statement {done.failure.statement} of {done.total}.</p>
                  <p className="break-words">{done.failure.message}</p>
                  <p className="text-slate-300">{done.undone ? "Nothing was changed." : done.failure.statement > 1 && done.statements.some((s, i) => !s.reads && i < done.failure.statement - 1) ? "The statements before it were applied and stay applied." : "Nothing before it changed any data."}</p>
                </div>
              ) : <p className="text-sm text-emerald-300">Finished: {done.total} {done.total === 1 ? "statement" : "statements"} in {(done.ms / 1000).toFixed(2)} seconds.</p>}
              {!done.undone && done.results.map((result, i) => <ResultTable key={i} result={result} number={i + 1} sql={done.statements[i].sql} />)}
            </div>
          )}
        </div>

        <aside className={`${card} self-start`}>
          <h2 className="text-sm font-semibold">Tables</h2>
          <label className="relative mt-3 block">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
            <input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Find a table" aria-label="Find a table" className={`${field} py-2 pl-8`} />
          </label>
          {tableError && <p className="mt-3 text-xs text-rose-300">{tableError}</p>}
          {!tables && !tableError && <Loader2 className="mt-3 h-4 w-4 animate-spin text-slate-400" />}
          <ul className="mt-3 max-h-[28rem] space-y-1 overflow-auto">
            {shown.map((table) => (
              <li key={table.name}>
                <details>
                  <summary className="cursor-pointer break-all rounded px-1 py-1 font-mono text-xs text-slate-200 hover:bg-slate-800">{table.name}</summary>
                  <div className="ml-3 border-l border-slate-800 pb-2 pl-2">
                    <button type="button" disabled={busy || Boolean(review)} onClick={() => openTable(table.name)} className="my-1 text-xs text-indigo-300 underline disabled:opacity-50">Write a SELECT</button>
                    {table.columns.map((column) => <p key={column.name} className="break-all text-[11px] text-slate-400"><span className="font-mono text-slate-300">{column.name}</span> {column.type}</p>)}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
