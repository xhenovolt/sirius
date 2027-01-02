import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

import { csvFrom } from "./csv.js";
import { controlCan, permissionsFor, sanitizePermissions } from "./permissions.js";
import { isReadOnlySql, riskOf, splitSql } from "./sql-split.js";

const parts = (sql) => splitSql(sql).statements.map((statement) => statement.sql);

test("SQL is cut at each ; but never inside text, names, or comments", () => {
  assert.deepEqual(parts("SELECT 1; SELECT 2;\nSELECT 3"), ["SELECT 1", "SELECT 2", "SELECT 3"]);
  assert.equal(parts("INSERT INTO t VALUES ('a;b', \"c;d\", 'it''s; ok', 'x\\';y')").length, 1);
  assert.equal(parts("SELECT `a;b` /* no; */ -- no;\n FROM t # no;\n").length, 1);
  assert.deepEqual(parts("-- hello;\n/* x */;\n"), []);
  for (const sql of ["SELECT 'abc", "SELECT 1 /* x", "DELIMITER //\nSELECT 1", "BEGIN; DELETE FROM t WHERE id = 1"]) assert.equal(splitSql(sql).ok, false, sql);
  assert.equal(splitSql("BEGIN; DELETE FROM t WHERE id = 1; COMMIT").ok, true);
});

test("every migration file can be pasted", async () => {
  const folder = new URL("../../../database/migrations/", import.meta.url);
  for (const file of await fs.readdir(folder)) {
    const split = splitSql(await fs.readFile(new URL(file, folder), "utf8"));
    assert.ok(split.ok && split.statements.length, `${file}: ${split.error}`);
  }
});

test("only statements known to read skip the password", () => {
  for (const sql of ["SELECT 1", "(SELECT 1) UNION (SELECT 2)", "show tables", "DESC users", "EXPLAIN DELETE FROM x", "EXPLAIN ANALYZE SELECT 1", "WITH c AS (SELECT 1) SELECT * FROM c",
    "SELECT REPLACE(a, 'x', 'y') FROM t", "SELECT 'DELETE FROM x'", "SELECT `update` FROM t", "-- DROP TABLE x\nSELECT 1"]) assert.equal(isReadOnlySql(sql), true, sql);
  for (const sql of ["DELETE FROM x", "INSERT INTO x VALUES (1)", "WITH c AS (SELECT 1) DELETE FROM x", "EXPLAIN ANALYZE DELETE FROM x", "SELECT 1 INTO OUTFILE '/tmp/x'", "SELECT * FROM x FOR UPDATE",
    "/*! DROP TABLE x */", "/*T! DELETE FROM x */", "SET GLOBAL a = 1", "CALL p()", "CREATE TABLE x (a INT)", "FLUSH PRIVILEGES"]) assert.equal(isReadOnlySql(sql), false, sql);
});

test("statements that can lose data are pointed out", () => {
  for (const sql of ["drop table x", "/*!40000 DROP TABLE x */", "TRUNCATE x", "ALTER TABLE x DROP a", "ALTER TABLE x MODIFY a INT", "REPLACE INTO x VALUES (1)", "EXPLAIN ANALYZE DELETE FROM x",
    "INSERT INTO x VALUES (1) ON DUPLICATE KEY UPDATE a = 1", "WITH c AS (SELECT 1) UPDATE x SET a = 1"]) assert.ok(riskOf(sql), sql);
  assert.match(riskOf("DELETE FROM x -- WHERE id=1"), /EVERY/);
  assert.match(riskOf("UPDATE x SET a = 'WHERE'"), /EVERY/);
  for (const sql of ["CREATE TABLE x (a INT)", "ALTER TABLE x ADD COLUMN a INT", "ALTER TABLE x DROP INDEX i", "INSERT INTO x VALUES ('DROP TABLE y')"]) assert.equal(riskOf(sql), null, sql);
});

test("row changes run as one unit; table changes cannot", () => {
  assert.equal(splitSql("INSERT INTO x VALUES (1); UPDATE x SET a = 2 WHERE a = 1; SELECT * FROM x").atomic, true);
  assert.equal(splitSql("INSERT INTO x VALUES (1); ALTER TABLE x ADD b INT").atomic, false);
  assert.equal(splitSql("SELECT 1").atomic, false);
});

test("only a super admin may use the SQL page or open a school", () => {
  for (const permission of ["sql.view", "sql.run", "schools.impersonate"]) {
    assert.equal(controlCan("XHENVOLT_SUPER_ADMIN", permission), true);
    for (const role of ["XHENVOLT_OPERATOR", "XHENVOLT_VIEWER", null]) assert.equal(controlCan(role, permission), false);
    assert.deepEqual(sanitizePermissions([permission]), []);
    assert.ok(!permissionsFor({ role: "XHENVOLT_OPERATOR", permissions: [permission] }).includes(permission));
  }
});

test("CSV keeps commas, quotes, and blanks, and never starts a formula", () => {
  assert.equal(csvFrom(["a", "b"], [["x,y", null], ['say "hi"', "-500.00"], ["=1+1", "+256700000001"], ["-cmd", "@x"]]),
    "a,b\r\n\"x,y\",\r\n\"say \"\"hi\"\"\",-500.00\r\n'=1+1,+256700000001\r\n'-cmd,'@x");
});
