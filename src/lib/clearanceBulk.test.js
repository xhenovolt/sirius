import test, { mock } from "node:test";
import assert from "node:assert/strict";

const tenantCalls = [];
const transactionCalls = [];
let candidateRows = [];
let failAudit = false;

mock.module("./db.js", { exports: { getDb: () => ({}) } });
mock.module("./dbTenant.js", {
  exports: {
    assertTenantId(schoolId) {
      if (!schoolId) throw new Error("missing school id");
    },
    async queryTenant(schoolId, sql, params) {
      tenantCalls.push({ schoolId, sql, params });
      if (/COUNT\(\*\) AS total/i.test(sql)) return [[{ total: "123" }]];
      if (/FROM clearance_allowances a/i.test(sql)) {
        return [[{ id: 1, fee_balance: "-25.00" }]];
      }
      if (/FROM students s/i.test(sql)) return [candidateRows];
      throw new Error(`unexpected tenant query: ${sql}`);
    },
    async queryTenantOne() {
      throw new Error("unexpected query");
    },
    async withTenantTransaction(schoolId, work) {
      transactionCalls.push({ schoolId, mutations: [] });
      const transaction = transactionCalls.at(-1);
      return work({
        async query(sql, params) {
          transaction.mutations.push({ sql, params });
          if (/SELECT id, student_uid/i.test(sql)) return [candidateRows];
          if (/INSERT INTO audit_logs/i.test(sql) && failAudit) throw new Error("audit write failed");
          return [{ affectedRows: 1 }];
        },
      });
    },
  },
});

const {
  BulkAllowanceLimitError,
  grantBulkClearanceAllowances,
  listSchoolAllowances,
  listPositiveBalanceStudents,
} = await import("./clearance.js");

function reset() {
  tenantCalls.length = 0;
  transactionCalls.length = 0;
  failAudit = false;
  candidateRows = [
    { id: 1, student_uid: "student-1" },
    { id: 2, student_uid: "student-2" },
  ];
}

test("active permission lists display zero outstanding while retaining signed ledger data", async () => {
  reset();
  const allowances = await listSchoolAllowances("school-a");

  assert.equal(allowances[0].fee_balance, "0.00");
  assert.equal(tenantCalls[0].schoolId, "school-a");
  assert.match(tenantCalls[0].sql, /school_id/i);
});

test("positive-balance candidates are filtered, paginated, and scoped to their school", async () => {
  reset();
  const result = await listPositiveBalanceStudents("school-a", {
    search: "Mina",
    className: "S1",
    stream: "Blue",
    studentType: "BOARDING",
    page: 2,
  });

  assert.equal(result.total, 123);
  assert.equal(result.page, 2);
  assert.equal(tenantCalls.length, 2);
  assert.ok(tenantCalls.every(({ schoolId, sql }) => schoolId === "school-a" && /school_id = \?/i.test(sql)));
  assert.deepEqual(tenantCalls[0].params, ["school-a", "Mina", "%Mina%", "%Mina%", "S1", "S1", "Blue", "Blue", "BOARDING", "BOARDING"]);
  assert.equal(tenantCalls[1].params.at(-2), 50);
  assert.equal(tenantCalls[1].params.at(-1), 50);
});

test("bulk grants replace active permissions, include a tenant audit, and run in a school transaction", async () => {
  reset();
  const result = await grantBulkClearanceAllowances("school-a", {
    search: "Mina",
    className: "S1",
    stream: "",
    studentType: "DAY",
    allowedUntil: "2026-12-01",
    reason: "Exam preparation",
    grantedBy: 7,
    grantedByEmail: "admin@example.test",
    request: { headers: { get: (name) => ({ "x-forwarded-for": "192.0.2.1, 192.0.2.2", "user-agent": "test-agent" })[name] || null } },
  });

  assert.deepEqual(result, { count: 2 });
  assert.equal(transactionCalls.length, 1);
  assert.equal(transactionCalls[0].schoolId, "school-a");
  const mutations = transactionCalls[0].mutations;
  assert.deepEqual(mutations[0].params, ["school-a", "%Mina%", "%Mina%", "S1", "DAY", 5001]);
  assert.equal(mutations.filter(({ sql }) => /UPDATE clearance_allowances/i.test(sql)).length, 1);
  assert.equal(mutations.filter(({ sql }) => /INSERT INTO clearance_allowances/i.test(sql)).length, 1);
  const audit = mutations.find(({ sql }) => /INSERT INTO audit_logs/i.test(sql));
  assert.ok(audit);
  assert.equal(audit.params[0], "school-a");
  assert.equal(audit.params[4], "192.0.2.1");
  const details = JSON.parse(audit.params[3]);
  assert.equal(details.count, 2);
  assert.equal(details.filters.searchApplied, true);
  assert.equal("search" in details.filters, false);
});

test("bulk grants exceeding the 5,000 student cap do not write permissions", async () => {
  reset();
  candidateRows = Array.from({ length: 5001 }, (_, index) => ({ id: index + 1, student_uid: `student-${index + 1}` }));

  await assert.rejects(
    grantBulkClearanceAllowances("school-a", {
      className: "S1",
      allowedUntil: "2026-12-01",
      reason: "Exam preparation",
      grantedBy: 7,
    }),
    BulkAllowanceLimitError,
  );
  assert.equal(transactionCalls[0].mutations.length, 1);
  assert.match(transactionCalls[0].mutations[0].sql, /LIMIT \? FOR UPDATE/i);
});

test("audit failure propagates so the tenant transaction can roll back all bulk writes", async () => {
  reset();
  failAudit = true;

  await assert.rejects(
    grantBulkClearanceAllowances("school-a", {
      stream: "Blue",
      allowedUntil: "2026-12-01",
      reason: "Exam preparation",
      grantedBy: 7,
    }),
    /audit write failed/,
  );
  assert.equal(transactionCalls[0].mutations.filter(({ sql }) => /INSERT INTO clearance_allowances/i.test(sql)).length, 1);
  assert.equal(transactionCalls[0].mutations.some(({ sql }) => /INSERT INTO audit_logs/i.test(sql)), true);
});
