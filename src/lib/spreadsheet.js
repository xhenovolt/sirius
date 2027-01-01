import { Readable } from "node:stream";
import ExcelJS from "exceljs";

/** Reads the first worksheet of an .xlsx or .csv upload into headers and row objects. */
export async function parseSpreadsheet(buffer, fileName) {
  const workbook = new ExcelJS.Workbook();
  if (/\.csv$/i.test(fileName)) {
    // Keep cells as text: ExcelJS otherwise turns "0012" into 12 and drops the
    // "+" from phone numbers.
    await workbook.csv.read(Readable.from([buffer]), { map: (value) => value });
  } else {
    await workbook.xlsx.load(buffer);
  }
  const worksheet = workbook.worksheets[0];
  if (!worksheet) return { headers: [], rows: [] };
  const seenHeaders = new Map();
  const headers = worksheet.getRow(1).values.slice(1).map((header, index) => {
    const base = String(header || "").trim() || `Column ${index + 1}`;
    const count = (seenHeaders.get(base) || 0) + 1;
    seenHeaders.set(base, count);
    return count === 1 ? base : `${base} (${count})`;
  });
  const rows = [];
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const values = row.values.slice(1);
    if (values.some((value) => value !== null && value !== undefined && String(value).trim() !== "")) rows.push(Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
  });
  return { headers, rows };
}
