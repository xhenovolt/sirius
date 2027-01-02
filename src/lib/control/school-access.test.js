import test, { mock } from "node:test";
import assert from "node:assert/strict";

let school, account, failOn, log;
const connection = {
  beginTransaction: async () => {}, commit: async () => log.push("COMMIT"), rollback: async () => log.push("ROLLBACK"), release: () => {},
  async query(sql) {
    log.push(sql);
    if (failOn?.test(sql)) throw new Error("write failed");
    if (/FROM schools/.test(sql)) return [school ? [school] : []];
    if (/FROM users/.test(sql)) return [account ? [account] : []];
    if (/FROM control_sessions/.test(sql)) return [[{ id: 5 }]];
    return [{ affectedRows: 1 }];
  },
};
mock.module("./db.js", { exports: { getConnection: async () => connection, query: async () => [] } });
const { accessOperator, isAccessToken, startSchoolAccess } = await import("./school-access.js");

const request = { headers: new Headers(), cookies: { get: () => ({ value: "control" }) } };
const start = () => startSchoolAccess("sch_a", { id: 1, name: "Op" }, request);
test.beforeEach(() => { school = { school_name: "A", status: "active" }; account = { id: 9, email: "a@x.test" }; failOn = null; log = []; });

test("opening a school gives a marked session and logs it on both sides first", async () => {
  const result = await start();
  assert.ok(result.ok && isAccessToken(result.token));
  assert.ok(log.some((sql) => /INTO control_audit_logs/.test(sql)) && log.some((sql) => /INTO audit_logs/.test(sql)));
  assert.equal(log.at(-1), "COMMIT");
  assert.equal(isAccessToken("a".repeat(64)), false);
});

test("nothing is opened when it cannot be logged", async () => {
  failOn = /INTO audit_logs/;
  await assert.rejects(start(), /write failed/);
  assert.equal(log.at(-1), "ROLLBACK");
});

test("suspended, missing, and ownerless schools are refused", async () => {
  school.status = "suspended"; assert.equal((await start()).status, 409);
  school = null; assert.equal((await start()).status, 404);
  school = { school_name: "A", status: "active" }; account = null; assert.equal((await start()).status, 409);
  assert.ok(!log.some((sql) => /^\s*INSERT/.test(sql)));
});

test("access that is no longer valid has no operator", async () => assert.equal(await accessOperator("xhenvolt.x"), null));
