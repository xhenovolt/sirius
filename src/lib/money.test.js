import test from "node:test";
import assert from "node:assert/strict";

import { formatMoney, normalizeMoney, outstandingBalance } from "./money.js";

test("money normalization preserves signed cents, removes redundant zeroes, and normalizes negative zero", () => {
  assert.equal(normalizeMoney("-00012.5"), "-12.50");
  assert.equal(normalizeMoney("000.05"), "0.05");
  assert.equal(normalizeMoney("-0.00"), "0.00");
  assert.equal(normalizeMoney("999999999999.99"), "999999999999.99");
});

test("outstanding balances clamp credits without changing their recorded amount", () => {
  assert.equal(normalizeMoney("-25.75"), "-25.75");
  assert.equal(outstandingBalance("-25.75"), "0.00");
  assert.equal(outstandingBalance("25.75"), "25.75");
  assert.equal(formatMoney("0.00"), "0");
});

test("money normalization rejects unsupported precision and malformed values", () => {
  for (const value of ["1.001", "1e3", "--1", ""]) {
    assert.throws(() => normalizeMoney(value), /Invalid decimal amount/);
  }
});
