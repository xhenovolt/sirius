/**
 * A Control Center super admin working inside a school as its school super admin,
 * without the school's password.
 *
 * The browser gets an ordinary school session, so every page and permission check
 * behaves exactly as it does for the school. What differs:
 *   • its token starts with a marker, so only these sessions need the extra check
 *     below, and ordinary sign-ins never depend on this table;
 *   • it ends after two hours, or as soon as the Control Center session ends or the
 *     operator stops being an active super admin;
 *   • both the platform's and the school's audit logs say who it was.
 */
import { randomBytes } from "node:crypto";
import { clientIp, CONTROL_COOKIE, hashToken } from "./auth.js";
import { getConnection, query } from "./db.js";

const MARKER = "xhenvolt.";
export const ACCESS_HOURS = 2;
/** Written as the session's device, so the school's "online" figure can leave these out. */
export const ACCESS_DEVICE = "Xhenvolt access";

export const isAccessToken = (token) => typeof token === "string" && token.startsWith(MARKER);
/** How the operator appears in the school's own records. */
export const operatorLabel = (name) => `Xhenvolt: ${name}`.slice(0, 200);

/** The operator behind a school session, or null when that access is no longer valid. */
export async function accessOperator(token) {
  const rows = await query(
    `SELECT c.id, c.name
       FROM control_school_access a
       JOIN control_sessions cs ON cs.id = a.control_session_id AND cs.user_id = a.control_user_id
       JOIN control_users c ON c.id = a.control_user_id
      WHERE a.token_hash = ? AND a.ended_at IS NULL
        AND cs.revoked_at IS NULL AND cs.expires_at > NOW()
        AND c.status = 'active' AND c.role = 'XHENVOLT_SUPER_ADMIN'
        AND (c.access_expires_at IS NULL OR c.access_expires_at > NOW())
      LIMIT 1`,
    [hashToken(token)],
  );
  return rows[0] ? { id: Number(rows[0].id), name: rows[0].name } : null;
}

/** Opens a school for the operator. Nothing is opened unless both logs were written. */
export async function startSchoolAccess(schoolId, operator, request) {
  const ip = clientIp(request);
  const connection = await getConnection();
  const run = async (sql, params) => (await connection.query(sql, params))[0];
  try {
    await connection.beginTransaction();
    const fail = async (status, reason) => { await connection.rollback(); return { ok: false, status, reason }; };

    const [school] = await run("SELECT school_name, status FROM schools WHERE school_id = ? AND deleted_at IS NULL LIMIT 1", [schoolId]);
    if (!school) return await fail(404, "School not found.");
    if (school.status === "suspended") return await fail(409, "This school is suspended. Reactivate it first.");

    const [account] = await run(
      `SELECT u.id, u.display_name, u.email
         FROM users u
         JOIN user_roles ur ON ur.user_id = u.id AND ur.school_id = u.school_id AND ur.is_active = 1
         JOIN roles r ON r.id = ur.role_id AND r.school_id = ur.school_id AND r.is_active = 1 AND r.is_super_admin = 1
        WHERE u.school_id = ? AND u.status = 'active' AND u.deleted_at IS NULL
        ORDER BY u.id LIMIT 1`,
      [schoolId],
    );
    if (!account) return await fail(409, "This school has no active super admin account to open.");

    const [session] = await run(
      "SELECT id FROM control_sessions WHERE token_hash = ? AND user_id = ? AND revoked_at IS NULL AND expires_at > NOW() LIMIT 1",
      [hashToken(request.cookies.get(CONTROL_COOKIE)?.value || ""), operator.id],
    );
    if (!session) return await fail(401, "Sign in to the Control Center again.");

    const token = MARKER + randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);
    await run(
      "INSERT INTO control_school_access (token_hash, control_user_id, control_session_id, school_id, user_id) VALUES (?, ?, ?, ?, ?)",
      [tokenHash, operator.id, session.id, schoolId, account.id],
    );
    await run(
      `INSERT INTO sessions (user_id, school_id, token_hash, expires_at, ip_address, user_agent)
       VALUES (?, ?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? HOUR), ?, ?)`,
      [account.id, schoolId, tokenHash, ACCESS_HOURS, ip, ACCESS_DEVICE],
    );
    await run(
      "INSERT INTO control_audit_logs (user_id, action, resource, metadata, ip) VALUES (?, 'school_access_started', ?, ?, ?)",
      [operator.id, `schools:${schoolId}`, JSON.stringify({ school: school.school_name, as: account.email }), ip],
    );
    await run(
      `INSERT INTO audit_logs (school_id, user_id, actor_email, action, entity_type, entity_id, ip_address)
       VALUES (?, ?, ?, 'xhenvolt.access_started', 'user', ?, ?)`,
      [schoolId, account.id, operatorLabel(operator.name), String(account.id), ip],
    );
    await connection.commit();
    return { ok: true, token, school: school.school_name };
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

/** Closes the access and logs it once in both places. Works after the Control Center session has ended too. */
export async function endSchoolAccess(token, request) {
  if (!isAccessToken(token)) return false;
  const tokenHash = hashToken(token);
  const [access] = await query(
    `SELECT a.id, a.control_user_id, a.school_id, a.user_id, c.name
       FROM control_school_access a LEFT JOIN control_users c ON c.id = a.control_user_id
      WHERE a.token_hash = ? LIMIT 1`,
    [tokenHash],
  );
  if (!access) return false;
  const closed = await query("UPDATE control_school_access SET ended_at = NOW() WHERE id = ? AND ended_at IS NULL", [access.id]);
  await query("DELETE FROM sessions WHERE token_hash = ? AND school_id = ?", [tokenHash, access.school_id]);
  if (!closed.affectedRows) return false;
  const ip = clientIp(request);
  await query(
    "INSERT INTO control_audit_logs (user_id, action, resource, ip) VALUES (?, 'school_access_ended', ?, ?)",
    [access.control_user_id, `schools:${access.school_id}`, ip],
  );
  await query(
    `INSERT INTO audit_logs (school_id, user_id, actor_email, action, entity_type, entity_id, ip_address)
     VALUES (?, ?, ?, 'xhenvolt.access_ended', 'user', ?, ?)`,
    [access.school_id, access.user_id, operatorLabel(access.name || "operator"), String(access.user_id), ip],
  );
  return true;
}
