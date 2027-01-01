import { NextResponse } from "next/server";
import { requireSchoolPermission } from "@/lib/auth";
import { saveSchoolTheme } from "@/lib/appearanceStore";
import { recordAuditLog } from "@/lib/audit";
import { schoolWriteBlock } from "@/lib/schoolWriteGuard";

export async function PUT(request) {
  const blocked = await schoolWriteBlock();
  if (blocked) return blocked;
  const admin = await requireSchoolPermission("school.settings.manage");
  if (!admin) return NextResponse.json({ error: "Permission to manage school settings is required." }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Choose a theme first." }, { status: 400 });
  try {
    const theme = await saveSchoolTheme(admin.school_id, body);
    await recordAuditLog({ session: admin, request, action: "school.theme_updated", entityType: "school", entityId: admin.school_id, details: theme });
    return NextResponse.json({ theme });
  } catch (error) {
    if (error?.code === "ER_BAD_FIELD_ERROR") {
      return NextResponse.json({ error: "Themes are not switched on yet. Ask Xhenvolt to apply database migration 018." }, { status: 503 });
    }
    console.error("School theme save failed", error);
    return NextResponse.json({ error: "Unable to save the theme." }, { status: 500 });
  }
}
