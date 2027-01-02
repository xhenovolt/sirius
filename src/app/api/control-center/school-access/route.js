/**
 * Control Center — work inside a school without its password. XHENVOLT_SUPER_ADMIN only.
 * POST { school_id } → this browser is signed in to the school for two hours
 * DELETE             → leave the school
 */
import { NextResponse } from "next/server";
import { requireControl } from "@/lib/control/guard";
import { ACCESS_HOURS, endSchoolAccess, isAccessToken, startSchoolAccess } from "@/lib/control/school-access";
import { SCHOOL_COOKIE } from "@/lib/sessionCookie";

export const runtime = "nodejs";

const cookie = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" };

export async function POST(request) {
  const g = await requireControl(request, "schools.impersonate");
  if (g.res) return g.res;
  // JSON only: a form on another website cannot send this type unasked.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ error: "JSON expected" }, { status: 415 });
  const body = await request.json().catch(() => null);
  if (typeof body?.school_id !== "string" || !body.school_id) return NextResponse.json({ error: "school_id is required" }, { status: 400 });
  try {
    const result = await startSchoolAccess(body.school_id, g.user, request);
    if (!result.ok) return NextResponse.json({ error: result.reason }, { status: result.status });
    // Moving from one school straight to another closes the first.
    await endSchoolAccess(request.cookies.get(SCHOOL_COOKIE)?.value, request).catch((error) => console.error("Previous school access not closed", error));
    const response = NextResponse.json({ success: true, school: result.school });
    response.cookies.set(SCHOOL_COOKIE, result.token, { ...cookie, maxAge: ACCESS_HOURS * 3600 });
    return response;
  } catch (error) {
    if (error?.code === "ER_NO_SUCH_TABLE") return NextResponse.json({ error: "Apply database migration 019 first, then try again." }, { status: 503 });
    console.error("School access failed", error);
    return NextResponse.json({ error: "Unable to open the school." }, { status: 503 });
  }
}

export async function DELETE(request) {
  const token = request.cookies.get(SCHOOL_COOKIE)?.value;
  const response = NextResponse.json({ success: true });
  // Never signs out an ordinary school user.
  if (!isAccessToken(token)) return response;
  try {
    await endSchoolAccess(token, request);
  } catch (error) {
    console.error("School access exit failed", error);
    return NextResponse.json({ error: "Unable to leave the school. Please try again." }, { status: 503 });
  }
  response.cookies.set(SCHOOL_COOKIE, "", { ...cookie, maxAge: 0 });
  return response;
}
