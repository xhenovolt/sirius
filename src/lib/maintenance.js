import { getMaintenance, isReadOnly } from "./control/platform-settings.js";

/**
 * Call first in every school route that changes data. Returns the response to
 * send while the platform is read-only, or null when writes are allowed. Reads
 * the setting uncached: a write must not slip through after an operator has
 * switched read-only mode on.
 */
export async function maintenanceBlock() {
  const { mode, message } = await getMaintenance({ fresh: true });
  if (!isReadOnly(mode)) return null;
  const notice = message.trim();
  return Response.json({
    error: `Sirius is read-only during maintenance, so nothing was changed.${notice ? ` ${notice}` : " Please try again later."}`,
    code: "MAINTENANCE_READ_ONLY",
  }, { status: 503 });
}

/** The notice for the school workspace, or null when there is none to show. */
export async function getMaintenanceNotice() {
  const { mode, message } = await getMaintenance();
  if (mode === "off") return null;
  const readOnly = isReadOnly(mode);
  return {
    readOnly,
    message: message.trim() || (readOnly
      ? "Sirius is undergoing maintenance."
      : "Sirius maintenance is planned. You can keep working as normal."),
  };
}
