export function getLoginFailureReason(user, passwordMatches) {
  if (!user) return "account_not_found";
  if (user.status !== "active") return "account_inactive";
  if (!passwordMatches) return "password_mismatch";
  // Checked last, so only someone who knows the password learns the school's state.
  if (user.school_deleted_at) return "school_archived";
  if (user.school_status === "suspended") return "school_suspended";
  return null;
}

/** Raised when correct credentials belong to a school that has been suspended or archived. */
export class SchoolAccessError extends Error {
  constructor(reason) {
    super(reason === "school_suspended"
      ? "Your school's Sirius access is suspended. Contact Xhenvolt support to restore it."
      : "Your school's Sirius workspace is closed. Contact Xhenvolt support for help.");
    this.name = "SchoolAccessError";
    this.status = 403;
  }
}
