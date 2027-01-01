/**
 * Runs SQL pasted into the Control Center, on the database the app already uses.
 *
 * Queries that only read run straight away. Anything else needs the operator's
 * password, and the word RUN when it can lose data. Every run is logged first: a
 * change that cannot be logged does not happen.
 */
import { createHash } from "node:crypto";
import { getConnection, query } from "./db.js";
import { clientIp, controlAudit, verifyPassword } from "./auth.js";
import { clearFailures, recentFailures, recordLoginAttempt, throttleDecision } from "./login-guard.js";
import { splitSql } from "./sql-split.js";

export const MAX_SQL = 1_000_000;
export const MAX_ROWS = 500;
const MAX_CELL = 5_000;
const MAX_RESULT_CHARS = 2_500_000;
const READ_TIMEOUT_MS = 30_000;
const LOGGED_SQL = 15_000;

export class SqlRefused extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** Password again before every change, counted by the same guard as sign-in. */
async function confirmPassword(user, password, ip) {
  if (!password) throw new SqlRefused("Enter your Control Center password to run this.", 403);
  const { failures, secondsSinceLast } = await recentFailures(user.email);
  const gate = throttleDecision(failures, secondsSinceLast);
  if (gate.blocked) throw new SqlRefused(`Too many wrong passwords. Try again in ${gate.retryAfterSec} seconds.`, 429);
  const rows = await query("SELECT password_hash FROM control_users WHERE id = ? AND status = 'active' LIMIT 1", [user.id]);
  if (rows[0] && await verifyPassword(password, rows[0].password_hash)) {
    await clearFailures(user.email);
    return;
  }
  await recordLoginAttempt(user.email, ip, false);
  throw new SqlRefused("Wrong password. Nothing was run.", 403);
}

/** One database value as the page shows it: null, or text. */
export function displayCell(value) {
  if (value === null || value === undefined) return null;
  if (Buffer.isBuffer(value)) return `[binary, ${value.length} bytes]`;
  const text = typeof value === "object" ? JSON.stringify(value) : String(value);
  return text.length > MAX_CELL ? `${text.slice(0, MAX_CELL)}… [${text.length} characters]` : text;
}

function runStatement(core, sql, budget) {
  return new Promise((resolve, reject) => {
    let columns = null;
    let more = false;
    let changed = null;
    const rows = [];
    const command = core.query({
      sql, rowsAsArray: true, dateStrings: true, supportBigNumbers: true, bigNumberStrings: true, jsonStrings: true,
    });
    command.on("error", reject);
    command.on("fields", (fields) => { if (fields) columns = fields.map((field) => field.name); });
    command.on("result", (row) => {
      if (!Array.isArray(row)) { changed = Number(row?.affectedRows || 0); return; }
      // Rows past the limit are read off the connection and dropped.
      if (rows.length >= MAX_ROWS || budget.left <= 0) { more = true; return; }
      const cells = row.map(displayCell);
      budget.left -= cells.reduce((sum, cell) => sum + (cell?.length ?? 4), 0);
      rows.push(cells);
    });
    command.on("end", () => resolve(columns ? { columns, rows, more } : { changed: changed ?? 0 }));
  });
}

/** Runs the SQL and returns what each statement gave back. Stops at the first error. */
export async function runSql({ sql, password, confirm }, user, request) {
  const ip = clientIp(request);
  const split = splitSql(sql);
  if (!split.ok) throw new SqlRefused(split.error);
  const { statements, atomic } = split;
  if (!statements.length) throw new SqlRefused("There is no SQL to run.");

  const readOnly = statements.every((statement) => statement.reads);
  if (!readOnly) {
    if (statements.some((statement) => statement.risk) && confirm !== "RUN") {
      throw new SqlRefused("Type RUN to confirm: this SQL can change or delete existing data.");
    }
    await confirmPassword(user, password, ip);
  }

  const reference = createHash("sha256").update(sql).digest("hex").slice(0, 12);
  await query(
    "INSERT INTO control_audit_logs (user_id, action, resource, metadata, ip) VALUES (?, ?, ?, ?, ?)",
    [user.id, readOnly ? "sql_query" : "sql_change_started", `sql:${reference}`,
      JSON.stringify({ statements: statements.length, sql: sql.slice(0, LOGGED_SQL) }), ip],
  );

  const connection = await getConnection();
  const results = [];
  const started = Date.now();
  let failure = null;
  try {
    // Not every server knows both settings; the row limit below still applies.
    await connection.query("SET SESSION max_execution_time = ?", [READ_TIMEOUT_MS]).catch(() => {});
    const limitRows = (rows) => connection.query(`SET SESSION sql_select_limit = ${rows}`).catch(() => {});
    const budget = { left: MAX_RESULT_CHARS };
    let limited = false;
    if (atomic) await connection.query("START TRANSACTION");
    for (const statement of statements) {
      if (statement.reads !== limited) {
        await limitRows(statement.reads ? MAX_ROWS + 1 : "DEFAULT");
        limited = statement.reads;
      }
      try {
        results.push(await runStatement(connection.connection, statement.sql, budget));
      } catch (error) {
        failure = { statement: results.length + 1, message: String(error?.sqlMessage || error?.message || error).slice(0, 1500) };
        break;
      }
    }
    if (atomic) await connection.query(failure ? "ROLLBACK" : "COMMIT");
  } finally {
    // Closed, not reused: a script may leave SET, USE or a lock behind.
    connection.destroy();
  }

  const ms = Date.now() - started;
  if (!readOnly) {
    await controlAudit(user.id, failure ? "sql_change_failed" : "sql_change_done", `sql:${reference}`, {
      statements: statements.length, ms,
      rows_changed: results.reduce((sum, result) => sum + (result.changed || 0), 0),
      ...(failure ? { failed_statement: failure.statement, error: failure.message, undone: atomic } : {}),
    }, ip);
  }
  return { ok: !failure, total: statements.length, ms, results, failure, undone: Boolean(failure && atomic) };
}

/** Tables and their columns, for the list beside the editor. */
export async function listTables() {
  const rows = await query(
    `SELECT table_name AS t, column_name AS c, column_type AS k
       FROM information_schema.columns WHERE table_schema = DATABASE()
      ORDER BY table_name, ordinal_position`,
  );
  const tables = new Map();
  for (const row of rows) {
    if (!tables.has(row.t)) tables.set(row.t, { name: row.t, columns: [] });
    tables.get(row.t).columns.push({ name: row.c, type: String(row.k) });
  }
  return [...tables.values()];
}
