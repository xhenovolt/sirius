import test, { mock } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

let state = { mode: "off", message: "" };
const reads = [];

mock.module("./control/platform-settings.js", {
  exports: {
    isReadOnly: (mode) => mode === "read_only",
    async getMaintenance(options) {
      reads.push(options);
      return state;
    },
  },
});

const { getMaintenanceNotice, maintenanceBlock } = await import("./maintenance.js");

test("only read-only mode blocks school writes, using an uncached read", async () => {
  state = { mode: "off", message: "" };
  assert.equal(await maintenanceBlock(), null);
  state = { mode: "banner", message: "Tonight at 9" };
  assert.equal(await maintenanceBlock(), null);
  state = { mode: "read_only", message: "Back at 10pm." };
  const response = await maintenanceBlock();
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.code, "MAINTENANCE_READ_ONLY");
  assert.match(body.error, /nothing was changed\. Back at 10pm\.$/);
  assert.ok(reads.every((options) => options?.fresh === true));
});

test("the workspace notice follows the mode and falls back to default wording", async () => {
  state = { mode: "off", message: "left over" };
  assert.equal(await getMaintenanceNotice(), null);
  state = { mode: "banner", message: "Tonight at 9" };
  assert.deepEqual(await getMaintenanceNotice(), { title: "Notice", readOnly: false, message: "Tonight at 9" });
  state = { mode: "read_only", message: " " };
  assert.deepEqual(await getMaintenanceNotice(), { title: "Read-only mode", readOnly: true, message: "Sirius is undergoing maintenance." });
});

test("every school route that changes data checks maintenance and subscription first", async () => {
  const root = new URL("../app/api/", import.meta.url);
  const exempt = /^(control-center|auth\/(login|logout|bootstrap))\//;
  const files = (await fs.readdir(root, { recursive: true }))
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => file.endsWith("route.js") && !exempt.test(file));
  const handler = /export (?:async )?(?:function|const) (POST|PUT|PATCH|DELETE)\b[^\n]*\n([^\n]*)/g;
  // Account recovery, signup, and user safety actions outlive a subscription.
  const maintenanceOnly = new Set(["POST auth/signup/route.js", "POST auth/forgot-password/route.js", "PATCH settings/route.js"]);
  let checked = 0;
  for (const file of files) {
    const source = await fs.readFile(new URL(file, root), "utf8");
    for (const [, method, firstLine] of source.matchAll(handler)) {
      const expected = maintenanceOnly.has(`${method} ${file}`) ? "maintenanceBlock" : "schoolWriteBlock";
      assert.ok(firstLine.includes(`await ${expected}()`), `${method} ${file} must call ${expected}() first`);
      checked += 1;
    }
  }
  assert.ok(checked >= 22, `found only ${checked} handlers`);
});
