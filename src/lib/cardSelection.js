/** Cards rendered per page; each carries a QR code and usually a photo. */
export const cardsPerPage = 500;

export const cardTypes = ["permanent", "temporary"];

function distinct(values) {
  return [...new Set(values.filter(Boolean))]
    .sort((left, right) => left.localeCompare(right, "en", { numeric: true }));
}

/** Reads card page filters from URL search parameters, ignoring anything malformed. */
export function readCardFilters(params) {
  const text = (key) => (typeof params?.[key] === "string" ? params[key].trim().slice(0, 200) : "");
  const page = Number(text("page"));
  return {
    type: cardTypes.includes(text("type")) ? text("type") : "permanent",
    className: text("class"),
    stream: text("stream"),
    search: text("search"),
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

/**
 * Picks the page of students to print from every active student. `total` counts
 * all matches, and a page past the end falls back to the last one.
 */
export function selectCardStudents(students, filters, pageSize = cardsPerPage) {
  const needle = filters.search.toLowerCase();
  const inClass = students.filter((student) => !filters.className || student.class_name === filters.className);
  const matches = inClass.filter((student) => (
    student.clearance_report_type === filters.type
    && (!filters.stream || student.stream === filters.stream)
    && (!needle || [student.full_name, student.student_account_no]
      .some((value) => String(value || "").toLowerCase().includes(needle)))
  ));
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const page = Math.min(filters.page, pageCount);
  const start = (page - 1) * pageSize;
  return {
    students: matches.slice(start, start + pageSize),
    total: matches.length,
    page,
    pageCount,
    from: matches.length ? start + 1 : 0,
    to: Math.min(start + pageSize, matches.length),
    classes: distinct(students.map((student) => student.class_name)),
    streams: distinct(inClass.map((student) => student.stream)),
  };
}
