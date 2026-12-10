export function normalizeMoney(value) {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!match) throw new Error("Invalid decimal amount.");
  const whole = match[2].replace(/^0+(?=\d)/, "");
  const fraction = (match[3] || "").padEnd(2, "0");
  const isZero = BigInt(whole) === 0n && Number(fraction) === 0;
  return `${match[1] && !isZero ? "-" : ""}${whole}.${fraction}`;
}

export function outstandingBalance(value) {
  const normalized = normalizeMoney(value ?? "0");
  return normalized.startsWith("-") ? "0.00" : normalized;
}

export function formatMoney(value, locale = "en-UG") {
  const normalized = normalizeMoney(value ?? "0");
  const amount = Number(normalized);
  return Number.isFinite(amount)
    ? amount.toLocaleString(locale, { maximumFractionDigits: 2 })
    : normalized;
}
