import test from "node:test";
import assert from "node:assert/strict";

import { readCardFilters, selectCardStudents } from "./cardSelection.js";

const students = Array.from({ length: 1203 }, (_, index) => ({
  id: index + 1,
  full_name: `Student ${index + 1}`,
  student_account_no: `A-${index + 1}`,
  class_name: index % 2 ? "S10" : "S2",
  stream: index % 4 < 2 ? "East" : null,
  clearance_report_type: index % 3 === 0 ? "temporary" : "permanent",
}));
const filters = (values) => readCardFilters(values);

test("paging reaches every matching student exactly once", () => {
  const seen = [];
  const { pageCount, total } = selectCardStudents(students, filters({}), 100);
  for (let page = 1; page <= pageCount; page += 1) {
    seen.push(...selectCardStudents(students, filters({ page: String(page) }), 100).students.map(({ id }) => id));
  }
  assert.equal(total, 802);
  assert.equal(seen.length, total);
  assert.equal(new Set(seen).size, total);
});

test("filters narrow by card type, class, stream, and name or account number", () => {
  const result = selectCardStudents(students, filters({ type: "temporary", class: "S2", stream: "East" }));
  assert.ok(result.total > 0);
  assert.ok(result.students.every((student) => (
    student.clearance_report_type === "temporary" && student.class_name === "S2" && student.stream === "East"
  )));
  assert.deepEqual(result.classes, ["S2", "S10"]);
  assert.deepEqual(selectCardStudents(students, filters({ search: "a-1202" })).students.map(({ id }) => id), [1202]);
});

test("malformed parameters and pages past the end are handled", () => {
  assert.deepEqual(filters({ type: "other", page: "-2", class: ["a", "b"] }), {
    type: "permanent", className: "", stream: "", search: "", page: 1,
  });
  const last = selectCardStudents(students, filters({ page: "99" }), 500);
  assert.deepEqual([last.page, last.pageCount, last.from, last.to], [2, 2, 501, 802]);
  assert.deepEqual([...["from", "to", "pageCount"]].map((key) => selectCardStudents([], filters({}))[key]), [0, 0, 1]);
});
