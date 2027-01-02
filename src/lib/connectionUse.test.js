import test, { mock } from "node:test";
import assert from "node:assert/strict";

// A pool that refuses a second connection while a request holds one. With a real
// pool that request would wait, for ever if every other request did the same.
let held = false;
const cards = 3;
const inserted = [];
function answer(sql, params) {
  if (sql.includes("JOIN subscription_plans")) return [[{ limits: { cards: 5, learners: 1 } }]];
  if (sql.includes("COUNT(*)")) return [[{ n: cards }]];
  if (sql.includes("FROM schools")) return [[{ school_id: "school-a" }]];
  if (sql.includes("FROM students")) return [params.slice(1).map((id) => ({ id }))];
  if (sql.includes("MAX(version)")) return [[{ version: 1 }]];
  if (sql.includes("INSERT INTO qr_identities")) { inserted.push(params[1]); return [{ insertId: params[1] }]; }
  return [[]];
}
mock.module("./db.js", {
  exports: {
    getDb: () => ({
      query: async (sql, params) => {
        assert.equal(held, false, `Used another connection inside a transaction: ${sql}`);
        return answer(sql, params);
      },
      getConnection: async () => {
        assert.equal(held, false);
        held = true;
        return {
          query: async (sql, params) => answer(sql, params),
          beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {},
          release: () => { held = false; },
        };
      },
    }),
  },
});
const { issueIdentitiesForStudents } = await import("./identity.js");
const { checkCapacity } = await import("./entitlements.js");

test("issuing cards uses one connection and still stops at the plan's limit", async () => {
  const issued = await issueIdentitiesForStudents("school-a", [1, 2, 3, 4]);
  assert.deepEqual(inserted, [1, 2]);
  assert.deepEqual(Object.keys(issued), ["1", "2"]);
  assert.equal(held, false);
});

test("capacity can be checked on the transaction's own connection", async () => {
  held = true;
  const executor = { query: async (sql, params) => answer(sql, params) };
  const over = await checkCapacity("school-a", "learners", 2, { executor, limit: 4 });
  assert.equal(over.body.code, "PLAN_LIMIT_REACHED");
  assert.equal(await checkCapacity("school-a", "learners", 1, { executor, limit: 4 }), null);
  held = false;
});
