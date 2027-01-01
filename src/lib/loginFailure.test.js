import test from "node:test";
import assert from "node:assert/strict";

import { getLoginFailureReason } from "./loginFailure.js";

test("login failures are classified without returning credential material", () => {
  assert.equal(getLoginFailureReason(null, false), "account_not_found");
  assert.equal(getLoginFailureReason({ status: "disabled" }, false), "account_inactive");
  assert.equal(getLoginFailureReason({ status: "active" }, false), "password_mismatch");
  assert.equal(getLoginFailureReason({ status: "active" }, true), null);
});

test("a suspended or archived school blocks sign-in only after the password is verified", () => {
  const user = { status: "active", school_status: "active", school_deleted_at: null };
  const suspended = { ...user, school_status: "suspended" };
  const archived = { ...user, school_deleted_at: new Date() };
  assert.equal(getLoginFailureReason(user, true), null);
  assert.equal(getLoginFailureReason(suspended, true), "school_suspended");
  assert.equal(getLoginFailureReason(archived, true), "school_archived");
  assert.equal(getLoginFailureReason(suspended, false), "password_mismatch");
  assert.equal(getLoginFailureReason(archived, false), "password_mismatch");
});
