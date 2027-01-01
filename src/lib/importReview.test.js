import test from "node:test";
import assert from "node:assert/strict";

import { savesZeroBalance } from "./importReview.js";

const row = { diffType: "NEW" };
const accepted = { rowDecision: "accepted", acceptedFields: [] };
const pending = { rowDecision: null, acceptedFields: [] };

test("a new student with a blank balance is flagged until one is entered or the row is rejected", () => {
  assert.equal(savesZeroBalance(row, { fee_balance: "" }, pending), true);
  assert.equal(savesZeroBalance(row, {}, accepted), true);
  assert.equal(savesZeroBalance(row, { fee_balance: "0" }, accepted), false);
  assert.equal(savesZeroBalance(row, { fee_balance: "500" }, pending), false);
  assert.equal(savesZeroBalance(row, { fee_balance: "" }, { rowDecision: "rejected", acceptedFields: [] }), false);
});

test("leaving the balance out of the accepted fields is flagged too", () => {
  const partial = (...acceptedFields) => ({ rowDecision: null, acceptedFields });
  assert.equal(savesZeroBalance(row, { fee_balance: "500" }, partial("first_name")), true);
  assert.equal(savesZeroBalance(row, { fee_balance: "500" }, partial("first_name", "fee_balance")), false);
});

test("existing and invalid rows are not flagged", () => {
  for (const diffType of ["CHANGED", "UNCHANGED", "INVALID", "DUPLICATE"]) {
    assert.equal(savesZeroBalance({ diffType }, { fee_balance: "" }, accepted), false);
  }
});
