import { createHash } from "node:crypto";
import { getDb } from "./db.js";
import { throttleDecision } from "./control/login-guard.js";

const windowMinutes = 60;

/** Raised when an email has too many recent failed sign-ins. */
export class LoginThrottledError extends Error {
  constructor(retryAfterSec) {
    const minutes = Math.ceil(retryAfterSec / 60);
    const wait = retryAfterSec < 60
      ? `${retryAfterSec} second${retryAfterSec === 1 ? "" : "s"}`
      : `${minutes} minute${minutes === 1 ? "" : "s"}`;
    super(`Too many failed sign-in attempts. Try again in ${wait}, or reset your password.`);
    this.name = "LoginThrottledError";
    this.status = 429;
    this.retryAfterSec = retryAfterSec;
  }
}

function emailKey(email) {
  return createHash("sha256").update(String(email || "").trim().toLowerCase()).digest("hex");
}

/**
 * Counts an attempt as failed BEFORE the password is checked, under a row lock,
 * so parallel guesses cannot slip past the limit. A successful sign-in clears
 * the count. Unknown emails are counted too, so the response never reveals
 * which accounts exist. Throws LoginThrottledError while the email is locked;
 * locked attempts are not counted, so retrying does not extend the wait.
 */
export async function reserveLoginAttempt(email) {
  const key = emailKey(email);
  const connection = await getDb().getConnection();
  try {
    await connection.beginTransaction();
    await connection.query(
      `INSERT INTO login_throttles (email_hash, failures) VALUES (?, 0)
       ON DUPLICATE KEY UPDATE email_hash = VALUES(email_hash)`,
      [key],
    );
    const [[row]] = await connection.query(
      `SELECT failures, TIMESTAMPDIFF(SECOND, last_attempt_at, CURRENT_TIMESTAMP) AS since
         FROM login_throttles WHERE email_hash = ? FOR UPDATE`,
      [key],
    );
    const since = Number(row.since);
    const failures = since >= windowMinutes * 60 ? 0 : Number(row.failures);
    const gate = throttleDecision(failures, since);
    if (gate.blocked) throw new LoginThrottledError(gate.retryAfterSec);
    await connection.query(
      "UPDATE login_throttles SET failures = ?, last_attempt_at = CURRENT_TIMESTAMP WHERE email_hash = ?",
      [failures + 1, key],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback().catch(() => {});
    // Deploying before migration 017 must not lock every school out.
    if (error?.code !== "ER_NO_SUCH_TABLE") throw error;
    console.error("Login throttling is off: apply migration 017_login_throttles.sql.");
  } finally {
    connection.release();
  }
}

/** Forgets failed attempts after a verified sign-in or password reset. */
export async function clearLoginAttempts(email) {
  try {
    await getDb().query(
      `DELETE FROM login_throttles
        WHERE email_hash = ? OR last_attempt_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL ? MINUTE)`,
      [emailKey(email), windowMinutes],
    );
  } catch (error) {
    if (error?.code !== "ER_NO_SUCH_TABLE") console.error("Failed to clear login attempts", error);
  }
}
