"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const initialFilters = { search: "", className: "", stream: "", studentType: "" };

export default function TemporaryPermissionsClient({ canManage }) {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ students: [], total: 0, page: 1, pageSize: 50 });
  const [allowedUntil, setAllowedUntil] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      const params = new URLSearchParams({ ...filters, page: String(page) });
      try {
        const response = await fetch(`/api/clearance/allowances/candidates?${params}`, {
          signal: controller.signal,
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Unable to load positive-balance students.");
        setResult(body);
      } catch (error) {
        if (error.name === "AbortError") return;
        console.error("Temporary permission candidates load failed", error);
        setMessage("Unable to load positive-balance students.");
      }
    }, 200);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [filters, page]);

  function changeFilter(key, value) {
    setPage(1);
    setFilters((current) => ({ ...current, [key]: value }));
  }

  async function grantBulk(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/clearance/allowances/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          search: filters.search,
          className: filters.className,
          stream: filters.stream,
          studentType: filters.studentType,
          allowedUntil,
          reason,
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        setMessage(body.error || "Unable to grant bulk permissions.");
        return;
      }
      setMessage(`Temporary permission granted to ${body.granted} students through ${body.allowedUntil}.`);
      setAllowedUntil("");
      setReason("");
      setPage(1);
      setFilters((current) => ({ ...current }));
    } catch (error) {
      console.error("Bulk temporary permission request failed", error);
      setMessage("Unable to grant bulk permissions. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel temporary-permission-panel">
      <div className="panel-heading">
        <div><p className="eyebrow">Positive balances</p><h2>{result.total} students need temporary permission</h2></div>
      </div>
      <p className="settings-help">
        This list includes active students with an outstanding balance greater than zero. Negative ledger credits display as zero and are not included. Individual permissions can be set on each student profile.
      </p>
      <div className="permission-filters">
        <label>Search student
          <input value={filters.search} maxLength={100} onChange={(event) => changeFilter("search", event.target.value)} placeholder="Name or student number" />
        </label>
        <label>Class
          <input value={filters.className} maxLength={64} onChange={(event) => changeFilter("className", event.target.value)} placeholder="e.g. S1" />
        </label>
        <label>Stream / house
          <input value={filters.stream} maxLength={64} onChange={(event) => changeFilter("stream", event.target.value)} placeholder="e.g. Blue" />
        </label>
        <label>Student type
          <select value={filters.studentType} onChange={(event) => changeFilter("studentType", event.target.value)}>
            <option value="">All types</option>
            <option value="DAY">Day</option>
            <option value="BOARDING">Boarding</option>
          </select>
        </label>
      </div>
      {canManage && (
        <form className="bulk-permission-form" onSubmit={grantBulk}>
          <strong>Grant to all filtered positive-balance students</strong>
          <p>Bulk grants require at least one class, stream, or student-type filter. At most 5,000 students can be changed in one operation.</p>
          <label>Allowed through
            <input type="date" value={allowedUntil} onChange={(event) => setAllowedUntil(event.target.value)} required />
          </label>
          <label>Reason
            <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} required placeholder="Reason for temporary school attendance" />
          </label>
          <button className="button button-primary" type="submit" disabled={busy || (!filters.className && !filters.stream && !filters.studentType)}>
            {busy ? "Applying..." : `Grant to all filtered students (${result.total})`}
          </button>
        </form>
      )}
      {message && <p className="permission-message" role="status">{message}</p>}
      {result.students.length === 0 ? (
        <div className="permission-empty">No active students with positive balances match these filters.</div>
      ) : (
        <>
          <div className="permission-candidate-list">
            {result.students.map((student) => (
              <div className="permission-candidate" key={student.student_uid}>
                <span>
                  <strong><Link href={`/students/${encodeURIComponent(student.student_uid)}`}>{student.full_name}</Link></strong>
                  <small>{student.student_account_no} · {[student.class_name || "No class", student.stream || "No stream", student.student_type || "Type unknown"].join(" · ")}</small>
                  <small>Outstanding balance: {student.fee_balance}{student.allowed_until ? ` · Temporary permission through ${String(student.allowed_until).slice(0, 10)}` : " · No active temporary permission"}</small>
                </span>
                <Link className="button permission-individual-link" href={`/students/${encodeURIComponent(student.student_uid)}`}>Manage individually</Link>
              </div>
            ))}
          </div>
          <div className="permission-pagination">
            <span>Showing {(page - 1) * result.pageSize + 1}–{Math.min(page * result.pageSize, result.total)} of {result.total}</span>
            <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1}>Previous</button>
            <button type="button" onClick={() => setPage((current) => current + 1)} disabled={page * result.pageSize >= result.total}>Next</button>
          </div>
        </>
      )}
    </section>
  );
}
