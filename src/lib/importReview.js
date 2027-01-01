// A new student is saved as owing 0 when the balance is blank or left out of
// the accepted fields.
export function savesZeroBalance(row, draft, decision) {
  if (row.diffType !== "NEW" || decision.rowDecision === "rejected") return false;
  const leftOut = !decision.rowDecision && decision.acceptedFields.length > 0 && !decision.acceptedFields.includes("fee_balance");
  return leftOut || !String(draft.fee_balance ?? "").trim();
}
