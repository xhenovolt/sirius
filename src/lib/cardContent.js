/** PURE: what each part of a card says and which colour it has. Shared by the screen, print, and Word. */
import { formatMoney, outstandingBalance } from "./money.js";

/** Components that are text; the others are pictures or the stamp. */
export const CARD_TEXT_FIELDS = new Set([
  "title", "school_name", "full_name", "student_account_no", "school_term", "school_phone",
  "class_name", "stream", "student_type", "fee_balance", "clearance_deadline", "issued_on",
  "signature_line", "accounts_department",
]);

const isoDate = (value) => /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));

export function formatCardDate(value) {
  if (!value) return "";
  const match = isoDate(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : String(value);
}

export function formatStampDate(value) {
  if (!value) return "";
  const match = isoDate(value);
  if (!match) return String(value);
  const month = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" })
    .format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))));
  return `${match[3]} ${month.toUpperCase()} ${match[1]}`;
}

function fieldValue(field, student, school) {
  if (field === "school_name") return school?.school_name || "School name";
  if (field === "school_term") return school?.current_term || "Current term";
  if (field === "school_phone") return school?.contact_phone || "School phone";
  if (field === "full_name") return student.full_name || "Student name";
  if (field === "student_account_no") return student.student_account_no || "Student number";
  if (["class_name", "stream", "student_type"].includes(field)) return student[field] || "Not set";
  if (field === "fee_balance") return formatMoney(outstandingBalance(student.fee_balance));
  return "";
}

export function cardLabel(element, school) {
  if (element.field === "school_term" && element.label.text === "TERM | "
    && (!school?.current_term || /^(?:(?:\d+)(?:st|nd|rd|th)?\s+)?term\b/i.test(school.current_term))) {
    return "";
  }
  return element.label.text;
}

export function cardValue(element, { template, student, school }) {
  const { field } = element;
  if (element.value.custom) return element.value.text;
  if (field === "title") return template.titleField === "custom" ? template.title : fieldValue(template.titleField, student, school);
  if (field === "clearance_deadline") return student.clearance_deadline ? formatCardDate(student.clearance_deadline) : "________________";
  if (field === "issued_on") return formatCardDate(student.issued_on) || "________________";
  if (field === "signature_line") return "................................";
  if (field === "accounts_department") return "(Accounts Dept.)";
  return fieldValue(field, student, school);
}

export function cardColor(color, template) {
  if (color === "accent") return template.accentColor;
  if (color === "text") return "#172522";
  if (color === "muted") return "#63736c";
  return color;
}

/** The label and value of a text component, each with its final look. */
export function cardTextRuns(element, { template, student, school }) {
  const color = cardColor(element.color, template);
  const part = (text, own) => ({
    text, size: own?.fontSize ?? element.fontSize, color: own?.color ? cardColor(own.color, template) : color,
    bold: own?.bold ?? element.bold, italic: own?.italic ?? element.italic,
    underline: element.underline || Boolean(own?.underline), strike: element.strikethrough || Boolean(own?.strikethrough),
  });
  const label = element.label.visible ? cardLabel(element, school) : "";
  const value = element.value.visible ? cardValue(element, { template, student, school }) : "";
  return [label && part(label, element.label.style), value && part(value, element.value.style)].filter(Boolean);
}

export function stampContent(template, student, school) {
  return {
    department: template.stampDepartment || "ACCOUNTS DEPT.",
    date: formatStampDate(student.clearance_stamp_date || student.issued_on) || "DATE",
    verdict: student.clearance_verdict === "NOT CLEARED" ? "NOT CLEARED" : "CLEARED",
    initials: school?.school_name?.split(/\s+/).slice(0, 3).map((part) => part[0]).join("") || "JPS",
  };
}
