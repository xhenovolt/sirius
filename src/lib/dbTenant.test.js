import test, { mock } from "node:test";
import assert from "node:assert/strict";

let log = [];
mock.module("./db.js", {
  exports: {
    getDb: () => ({
      getConnection: async () => ({
        query: async (sql) => { log.push(sql); return [[]]; },
        beginTransaction: async () => { log.push("begin"); },
        commit: async () => { log.push("commit"); },
        rollback: async () => { log.push("rollback"); },
        release: () => { log.push("release"); },
      }),
    }),
  },
});
const { withTenantTransaction } = await import("./dbTenant.js");
const conflict = Object.assign(new Error("Deadlock found"), { errno: 1213 });

/** Fails with `error` for the first `times` runs. */
function failing(times, error = conflict) {
  let runs = 0;
  return { work: async () => { runs += 1; if (runs <= times) throw error; return "done"; }, runs: () => runs };
}

test("a database conflict is retried in a new transaction", async () => {
  log = [];
  const job = failing(2);
  assert.equal(await withTenantTransaction("school-a", job.work, { readCommitted: true, retries: 3 }), "done");
  const isolation = "SET TRANSACTION ISOLATION LEVEL READ COMMITTED";
  assert.deepEqual(log, [isolation, "begin", "rollback", isolation, "begin", "rollback", isolation, "begin", "commit", "release"]);
});

test("retries stop, and other errors are never retried", async () => {
  const stuck = failing(9);
  await assert.rejects(withTenantTransaction("school-a", stuck.work, { retries: 1 }), conflict);
  assert.equal(stuck.runs(), 2);
  const broken = failing(1, new Error("No such column"));
  await assert.rejects(withTenantTransaction("school-a", broken.work, { retries: 3 }), /No such column/);
  assert.equal(broken.runs(), 1);
});

test("other transactions keep their behaviour: one try, default isolation", async () => {
  log = [];
  const job = failing(1);
  await assert.rejects(withTenantTransaction("school-a", job.work), conflict);
  assert.deepEqual(log, ["begin", "rollback", "release"]);
});
