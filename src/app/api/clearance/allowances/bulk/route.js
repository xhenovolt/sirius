import { NextResponse } from "next/server";
import { requireSchoolPermission } from "@/lib/auth";
import {
  BulkAllowanceLimitError,
  grantBulkClearanceAllowances,
  kampalaDate,
} from "@/lib/clearance";
import { schoolWriteBlock } from "@/lib/schoolWriteGuard";

function isDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export async function POST(request) {
  const blocked = await schoolWriteBlock();
  if (blocked) return blocked;
  const admin = await requireSchoolPermission("clearance.manage");
  if (!admin) return NextResponse.json({ error: "Permission to manage clearance permissions is required." }, { status: 403 });

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "A valid JSON request body is required." }, { status: 400 });
  }

  const className = typeof body?.className === "string" ? body.className.trim() : "";
  const stream = typeof body?.stream === "string" ? body.stream.trim() : "";
  const search = typeof body?.search === "string" ? body.search.trim() : "";
  const rawStudentType = typeof body?.studentType === "string" ? body.studentType.trim().toUpperCase() : "";
  const allowedUntil = body?.allowedUntil;
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (![className, stream].every((value) => value.length <= 64)) {
    return NextResponse.json({ error: "Class and stream filters must be 64 characters or fewer." }, { status: 400 });
  }
  if (search.length > 100) {
    return NextResponse.json({ error: "Search filter must be 100 characters or fewer." }, { status: 400 });
  }
  if (rawStudentType && !["DAY", "BOARDING"].includes(rawStudentType)) {
    return NextResponse.json({ error: "Student type must be DAY or BOARDING." }, { status: 400 });
  }
  if (!className && !stream && !rawStudentType) {
    return NextResponse.json({ error: "Choose at least one class, stream, or student-type filter before granting in bulk." }, { status: 400 });
  }
  if (!isDate(allowedUntil) || allowedUntil < kampalaDate()) {
    return NextResponse.json({ error: "Permission expiry must be today or a future date." }, { status: 400 });
  }
  if (!reason || reason.length > 500) {
    return NextResponse.json({ error: "A reason of 1 to 500 characters is required." }, { status: 400 });
  }

  try {
    const result = await grantBulkClearanceAllowances(admin.school_id, {
      search,
      className,
      stream,
      studentType: rawStudentType,
      allowedUntil,
      reason,
      grantedBy: admin.id,
      grantedByEmail: admin.email,
      request,
    });
    if (result.count === 0) {
      return NextResponse.json({ error: "No active students with positive balances match those filters." }, { status: 404 });
    }
    return NextResponse.json({ granted: result.count, allowedUntil }, { status: 201 });
  } catch (error) {
    if (error instanceof BulkAllowanceLimitError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Bulk clearance allowance grant failed", error);
    return NextResponse.json({ error: "Unable to grant bulk temporary permissions." }, { status: 503 });
  }
}
