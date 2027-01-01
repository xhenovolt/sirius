import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

import { suggestColumnMapping } from "./importMapping.js";
import { fieldAliases, normalizeRow, validateRow } from "./imports.js";
import { parseSpreadsheet } from "./spreadsheet.js";

const root = new URL("../../", import.meta.url);

test("both import guides cover every column, and each heading they list is recognized", async () => {
  const guide = await fs.readFile(new URL("EXCEL_IMPORT_FORMAT.md", root), "utf8");
  const page = await fs.readFile(new URL("src/app/(public)/documentation/page.js", root), "utf8");
  for (const field of Object.keys(fieldAliases)) {
    const inGuide = guide.split("## Heading aliases")[1].match(new RegExp(`\\| \`${field}\` \\| (.+) \\|`))?.[1];
    const inPage = page.match(new RegExp(`column: "${field}", aliases: "(.+)"`))?.[1];
    assert.ok(inGuide && page.includes(`name: "${field}"`), `${field} is missing from a guide`);
    assert.equal(inGuide, inPage);
    for (const heading of inGuide.split(", ")) {
      const suggestion = suggestColumnMapping([heading])[field];
      assert.deepEqual([suggestion.header, suggestion.reason], [heading, "header"], `${heading} → ${field}`);
    }
  }
});

test("the example file maps and validates without errors", async () => {
  const { headers, rows } = await parseSpreadsheet(await fs.readFile(new URL("example-students.csv", root)), "example-students.csv");
  const mapping = Object.fromEntries(Object.entries(suggestColumnMapping(headers, rows)).map(([field, { header }]) => [field, header]));
  assert.ok(Object.values(mapping).every(Boolean));
  for (const row of rows) assert.deepEqual(validateRow(normalizeRow(row, mapping)), []);
});
