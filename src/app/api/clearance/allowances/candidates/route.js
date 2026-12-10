import { NextResponse } from "next/server";
import { requireSchoolPermission } from "@/lib/auth";
import { listPositiveBalanceStudents } from "@/lib/clearance";

function filterValue(value, maxLength) {
  const cleaned = String(value || "").trim();
  return cleaned.length <= maxLength ? cleaned : null;
}

export async function GET(request) {
  const session = await requireSchoolPermission("clearance.view");
  if (!session) return NextResponse.json({ error: "Permission to view clearance permissions is required." }, { status: 403 });

  const params = request.nextUrl.searchParams;
  const search = filterValue(params.get("search"), 100);
  const className = filterValue(params.get("className"), 64);
  const stream = filterValue(params.get("stream"), 64);
  const rawStudentType = filterValue(params.get("studentType"), 16);
  const page = Number(params.get("page") || 1);
  if (search === null || className === null || stream === null || rawStudentType === null) {
    return NextResponse.json({ error: "A filter value is too long." }, { status: 400 });
  }
  const studentType = rawStudentType.toUpperCase();
  if (studentType && !["DAY", "BOARDING"].includes(studentType)) {
    return NextResponse.json({ error: "Student type must be DAY or BOARDING." }, { status: 400 });
  }
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) {
    return NextResponse.json({ error: "A valid results page is required." }, { status: 400 });
  }

  try {
    const result = await listPositiveBalanceStudents(session.school_id, {
      search,
      className,
      stream,
      studentType,
      page,
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("Positive balance student list failed", error);
    return NextResponse.json({ error: "Unable to load positive-balance students." }, { status: 503 });
  }
}
