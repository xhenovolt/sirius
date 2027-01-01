import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import ExcelJS from "exceljs";

import { parseSpreadsheet } from "./spreadsheet.js";

test("parseSpreadsheet reads the example CSV", async () => {
  const buffer = await fs.readFile(new URL("../../example-students.csv", import.meta.url));
  const { headers, rows } = await parseSpreadsheet(buffer, "example-students.CSV");
  assert.equal(headers[0], "admission_number");
  assert.equal(rows.length, 4);
  assert.equal(rows[0].first_name, "Amina");
  assert.equal(rows[0].parent_phone, "+254700000001");
});

test("parseSpreadsheet keeps CSV identifiers as text and handles BOM, quotes, and blank lines", async () => {
  const csv = '\uFEFFstudent_account_no,first_name,last_name,stdtype\r\n0012,"Ann, Mary",Óké,day\r\n\r\n2026-01-02,Ben,Okot,\r\n';
  const { headers, rows } = await parseSpreadsheet(Buffer.from(csv), "students.csv");
  assert.deepEqual(headers, ["student_account_no", "first_name", "last_name", "stdtype"]);
  assert.deepEqual(rows, [
    { student_account_no: "0012", first_name: "Ann, Mary", last_name: "Óké", stdtype: "day" },
    { student_account_no: "2026-01-02", first_name: "Ben", last_name: "Okot", stdtype: "" },
  ]);
});

test("parseSpreadsheet still reads xlsx files", async () => {
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet("Students").addRows([["student_account_no", "first_name"], ["A-1", "Amina"]]);
  const { rows } = await parseSpreadsheet(Buffer.from(await workbook.xlsx.writeBuffer()), "students.xlsx");
  assert.deepEqual(rows, [{ student_account_no: "A-1", first_name: "Amina" }]);
});
