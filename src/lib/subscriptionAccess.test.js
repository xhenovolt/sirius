import test from "node:test";
import assert from "node:assert/strict";

import { extendedTrialEnd, getSubscriptionNotice, resolveSubscription, subscriptionBlock } from "./subscriptionAccess.js";

test("a plan lasts through its end date and ignores trial settings", () => {
  const school = { plan: "starter", planEndsOn: "2027-03-10", createdOn: "2020-01-01", trialDays: "30" };
  assert.deepEqual(resolveSubscription(school, "2027-03-10"), { isTrial: false, endsOn: "2027-03-10", expired: false });
  assert.equal(resolveSubscription(school, "2027-03-11").expired, true);
  assert.equal(resolveSubscription({ ...school, planEndsOn: null }, "2027-03-11").expired, false);
});

test("a school without a plan gets the trial length, counted from creation", () => {
  const school = { plan: null, createdOn: "2027-02-01", trialDays: "30" };
  assert.deepEqual(resolveSubscription(school, "2027-03-03"), { isTrial: true, endsOn: "2027-03-03", expired: false });
  assert.equal(resolveSubscription(school, "2027-03-04").expired, true);
  assert.equal(resolveSubscription({ ...school, trialEndsOn: "2027-06-01" }, "2027-03-04").expired, false);
});

test("an unlimited, missing, or invalid trial length never locks a school", () => {
  for (const trialDays of ["0", 0, null, undefined, "", "soon", -5]) {
    assert.deepEqual(
      resolveSubscription({ plan: "", createdOn: "2020-01-01", trialDays }, "2027-03-04"),
      { isTrial: true, endsOn: null, expired: false },
    );
  }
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

test("trial schools are told to choose a plan", async () => {
  const session = { subscriptionIsTrial: true, subscriptionExpired: true, subscriptionEndsOn: "2027-03-03" };
  assert.match((await subscriptionBlock(session).json()).error, /free trial ended on 3 March 2027.*choose a plan/);
  assert.equal(getSubscriptionNotice(session, "2027-03-04").title, "Free trial ended");
});

test("extending a trial adds to the time left, or starts from today once it has ended", () => {
  assert.equal(extendedTrialEnd("2027-03-20", 14, "2027-03-10"), "2027-04-03");
  assert.equal(extendedTrialEnd("2027-01-05", 14, "2027-03-10"), "2027-03-24");
  for (const days of [0, -1, 1.5, 366, NaN]) assert.equal(extendedTrialEnd("2027-03-20", days, "2027-03-10"), null);
});
