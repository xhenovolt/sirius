import { getSession } from "./auth.js";
import { maintenanceBlock } from "./maintenance.js";
import { subscriptionBlock } from "./subscriptionAccess.js";

/**
 * Call first in every school route that changes data. Returns the response to
 * send when changes are off (platform maintenance, or the school's plan has
 * ended), or null to proceed. It does not check permissions.
 */
export async function schoolWriteBlock() {
  return (await maintenanceBlock()) || subscriptionBlock(await getSession());
}
