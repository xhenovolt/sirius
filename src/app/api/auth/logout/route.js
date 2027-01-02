import { NextResponse } from "next/server";
import { destroySession, getSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request) {
  try {
    const session = await getSession();
    await destroySession(request);
    // Leaving a school as Xhenvolt is logged by destroySession.
    if (session && !session.operator) await recordAuditLog({ session, request, action: "logout", entityType: "user", entityId: String(session.id) });
  } catch (error) { console.error("Logout failed", error); }
  return NextResponse.json({ ok: true });
}