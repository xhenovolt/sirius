import test from "node:test";
import assert from "node:assert/strict";

import { LoginThrottledError } from "./loginThrottle.js";

test("a locked sign-in reports the wait in readable units", () => {
  const short = new LoginThrottledError(1);
  assert.equal(short.status, 429);
  assert.equal(short.retryAfterSec, 1);
  assert.match(short.message, /in 1 second,/);
  assert.match(new LoginThrottledError(30).message, /in 30 seconds,/);
  assert.match(new LoginThrottledError(60).message, /in 1 minute,/);
  assert.match(new LoginThrottledError(61).message, /in 2 minutes,/);
});
