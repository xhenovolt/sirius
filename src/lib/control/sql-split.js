/**
 * PURE: split pasted SQL into single statements, say which ones only read, and
 * point out the ones that can lose data. Knows quotes, backticks and comments,
 * so a ";" inside text never cuts a statement in half.
 *
 * The SQL page (preview) and the server (the run itself) both use this file, so
 * what an operator confirms is what runs.
 */

/** The statement without comments or quoted text: for recognising it, never for running it. */
function bones(sql) {
  // One pass from left to right: an apostrophe inside a comment is not text, and
  // "--" inside text is not a comment. Code hidden in /*! … */ (or TiDB's
  // /*T! … */) does run, so only its markers are removed.
  return sql.replace(
    /'(?:[^'\\]|\\[\s\S]|'')*'|"(?:[^"\\]|\\[\s\S]|"")*"|(`(?:[^`]|``)*`)|\/\*[TM]?!(?:\d+|\[[^\]]*\])?|\/\*[\s\S]*?\*\/|\*\/|--(?=\s|$)[^\n]*|#[^\n]*/g,
    (match, name) => (name ? " x " : match[0] === "'" || match[0] === '"' ? "''" : " "),
  ).replace(/\s+/g, " ").trim().toUpperCase();
}

/** Why this statement can lose data, or null. */
export function riskOf(sql) {
  const s = bones(sql).replace(/^EXPLAIN ANALYZE (FORMAT ?= ?\S+ )?/, "");
  if (/^DROP (DATABASE|SCHEMA)\b/.test(s)) return "Deletes a whole database";
  if (/^DROP (TEMPORARY )?TABLE\b/.test(s)) return "Deletes a table and all its data";
  if (/^TRUNCATE\b/.test(s)) return "Empties a table";
  if (/^ALTER TABLE\b/.test(s)) {
    if (/\bDROP (?!INDEX\b|KEY\b|FOREIGN\b|PRIMARY\b|CONSTRAINT\b|CHECK\b|DEFAULT\b)/.test(s)) return "Deletes a column or partition and its data";
    if (/\b(MODIFY|CHANGE)\b/.test(s)) return "Changes a column; values may be cut or lost";
  }
  if (/^(WITH\b.*\b)?DELETE\b/.test(s)) return /\bWHERE\b/.test(s) ? "Deletes rows" : "Deletes EVERY row in the table";
  if (/^(WITH\b.*\b)?UPDATE\b/.test(s)) return /\bWHERE\b/.test(s) ? "Changes existing rows" : "Changes EVERY row in the table";
  if (/^REPLACE\b/.test(s) || /^INSERT\b.*\bON DUPLICATE KEY UPDATE\b/.test(s)) return "Can overwrite existing rows";
  if (/^(GRANT|REVOKE|(CREATE|ALTER|DROP) (USER|ROLE)|SET GLOBAL|SET PASSWORD)\b/.test(s)) return "Changes database accounts or server settings";
  return null;
}

/** True only for statements known to change nothing. Anything unfamiliar counts as a change. */
export function isReadOnlySql(sql) {
  const s = bones(sql).replace(/^[( ]+/, "");
  if (/^(SHOW|DESCRIBE|DESC)\b/.test(s)) return true;
  const writes = /\b(INTO|INSERT|UPDATE|DELETE)\b|\bREPLACE\b(?! ?\()/.test(s);
  if (/^EXPLAIN\b/.test(s)) return !/^EXPLAIN ANALYZE\b/.test(s) || !writes;
  return /^(SELECT|WITH|TABLE|VALUES)\b/.test(s) && !writes;
}

/** Row changes that a transaction can undo. Table changes (CREATE, ALTER, DROP…) cannot be. */
const isRowChange = (sql) => /^(INSERT|UPDATE|DELETE|REPLACE|WITH)\b/.test(bones(sql));

/** PURE: { ok, statements: [{ sql, risk, reads }], atomic } or { ok: false, error }. */
export function splitSql(script) {
  const statements = [];
  const n = script.length;
  let start = 0;
  let i = 0;
  const push = (end) => {
    const sql = script.slice(start, end).trim();
    if (bones(sql)) statements.push({ sql, risk: riskOf(sql), reads: isReadOnlySql(sql) });
  };
  while (i < n) {
    const c = script[i];
    const next = script[i + 1];
    if (c === "'" || c === '"' || c === "`") {
      let j = i + 1;
      for (; j < n; j += 1) {
        if (script[j] === "\\" && c !== "`") { j += 1; continue; }
        if (script[j] === c) {
          if (script[j + 1] !== c) break;
          j += 1;
        }
      }
      if (j >= n) return { ok: false, error: `A ${c} is opened but never closed, near: ${script.slice(i, i + 40)}` };
      i = j + 1;
    } else if (c === "#" || (c === "-" && next === "-" && (i + 2 >= n || /\s/.test(script[i + 2])))) {
      const j = script.indexOf("\n", i);
      i = j < 0 ? n : j + 1;
    } else if (c === "/" && next === "*") {
      const j = script.indexOf("*/", i + 2);
      if (j < 0) return { ok: false, error: "A /* comment is opened but never closed" };
      i = j + 2;
    } else if (c === ";") {
      push(i);
      i += 1;
      start = i;
    } else i += 1;
  }
  push(n);

  let open = false;
  for (const { sql } of statements) {
    const s = bones(sql);
    if (/^DELIMITER\b/.test(s)) return { ok: false, error: "DELIMITER belongs to the mysql program and does not work here, so procedures and triggers cannot be created from this page." };
    if (/^(BEGIN|START TRANSACTION)\b/.test(s)) open = true;
    if (/^(COMMIT|ROLLBACK)\b(?! TO\b)/.test(s)) open = false;
  }
  if (open) return { ok: false, error: "This starts a transaction but never ends it, so its changes would be lost. Add COMMIT at the end." };

  return {
    ok: true,
    statements,
    // Row changes only: run them together, so a failure undoes all of them.
    atomic: statements.some((s) => !s.reads) && statements.every((s) => s.reads || isRowChange(s.sql)),
  };
}
