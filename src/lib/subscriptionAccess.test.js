import test from "node:test";
import assert from "node:assert/strict";

import { getSubscriptionNotice, isSubscriptionExpired, subscriptionBlock } from "./subscriptionAccess.js";

test("a plan lasts through its end date", () => {
  const school = { plan: "starter", endsOn: "2027-03-10" };
  assert.equal(isSubscriptionExpired(school, "2027-03-10"), false);
  assert.equal(isSubscriptionExpired(school, "2027-03-11"), true);
});

test("schools without a plan or an end date never expire", () => {
  assert.equal(isSubscriptionExpired({ plan: null, endsOn: "2020-01-01" }, "2027-03-11"), false);
  assert.equal(isSubscriptionExpired({ plan: "starter", endsOn: null }, "2027-03-11"), false);
});

test("only an expired school is refused changes", async () => {
  assert.equal(subscriptionBlock(null), null);
  assert.equal(subscriptionBlock({ subscriptionExpired: false }), null);
  const response = subscriptionBlock({ subscriptionExpired: true, subscriptionEndsOn: "2027-03-10" });
  assert.equal(response.status, 403);
  const body = await response.json();
  assert.equal(body.code, "SUBSCRIPTION_EXPIRED");
  assert.match(body.error, /ended on 10 March 2027/);
});

test("administrators are warned for the last 14 days, and everyone sees an ended plan", () => {
  const admin = { isSchoolAdmin: true, subscriptionExpired: false, subscriptionEndsOn: "2027-03-15" };
  assert.equal(getSubscriptionNotice(admin, "2027-02-28"), null);
  assert.equal(getSubscriptionNotice(admin, "2027-03-01").title, "Subscription ending soon");
  assert.equal(getSubscriptionNotice({ ...admin, isSchoolAdmin: false }, "2027-03-14"), null);
  const ended = getSubscriptionNotice({ isSchoolAdmin: false, subscriptionExpired: true, subscriptionEndsOn: "2027-03-15" }, "2027-03-16");
  assert.equal(ended.readOnly, true);
});
