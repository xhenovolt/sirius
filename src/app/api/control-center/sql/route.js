/**
 * Control Center — run SQL on the Sirius database. XHENVOLT_SUPER_ADMIN only.
 * GET  → tables and columns
 * POST { sql, password?, confirm? } → run it (password for anything but reading)
 */
import { NextResponse } from "next/server";
import { requireControl } from "@/lib/control/guard";
import { listTables, MAX_SQL, runSql, SqlRefused } from "@/lib/control/sql-runner";

export const runtime = "nodejs";
export const maxDuration = 60;

const noStore = { headers: { "Cache-Control": "private, no-store" } };

export async function GET(request) {
  const g = await requireControl(request, "sql.view");
  if (g.res) return g.res;
  try {
    return NextResponse.json({ success: true, tables: await listTables() }, noStore);
  } catch (error) {
    console.error("Control SQL table list failed", error);
    return NextResponse.json({ error: "Unable to load the table list." }, { status: 503 });
  }
}

export async function POST(request) {
  const g = await requireControl(request, "sql.run");
  if (g.res) return g.res;
  // JSON only: a form on another website cannot send this type unasked.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "JSON expected" }, { status: 415 });
  }
  const body = await request.json().catch(() => null);
  if (typeof body?.sql !== "string") return NextResponse.json({ error: "Paste some SQL first." }, { status: 400 });
  if (body.sql.length > MAX_SQL) return NextResponse.json({ error: "The SQL is too long (1 MB at most)." }, { status: 413 });
  try {
    const result = await runSql({
      sql: body.sql,
      password: typeof body.password === "string" ? body.password : "",
      confirm: body.confirm,
    }, g.user, request);
    return NextResponse.json({ success: true, result }, noStore);
  } catch (error) {
    if (error instanceof SqlRefused) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Control SQL run failed", error);
    return NextResponse.json({
      error: "The run stopped unexpectedly and may have been partly applied. Check your data before running it again.",
    }, { status: 503 });
  }
}
