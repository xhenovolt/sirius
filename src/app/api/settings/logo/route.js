import { NextResponse } from "next/server";
import { requireSchoolPermission } from "@/lib/auth";
import { queryTenant } from "@/lib/dbTenant";
import { uploadSchoolLogo } from "@/lib/cloudinary";
import { recordAuditLog } from "@/lib/audit";
import { schoolWriteBlock } from "@/lib/schoolWriteGuard";

export const runtime = "nodejs";

export async function POST(request) {
  const blocked = await schoolWriteBlock();
  if (blocked) return blocked;
  const admin = await requireSchoolPermission("school.settings.manage");
  if (!admin) return NextResponse.json({ error: "Permission to manage school settings is required." }, { status: 403 });
  const file = (await request.formData()).get("logo");
  if (!file || typeof file.arrayBuffer !== "function" || !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 3 * 1024 * 1024) return NextResponse.json({ error: "Please choose a JPG, PNG, or WebP logo smaller than 3 MB." }, { status: 400 });
  try {
    const upload = await uploadSchoolLogo(Buffer.from(await file.arrayBuffer()), admin.school_id);
    await queryTenant(admin.school_id, "UPDATE schools SET logo_url = ?, updated_at = CURRENT_TIMESTAMP WHERE school_id = ?", [upload.secure_url, admin.school_id]);
    await recordAuditLog({ session: admin, request, action: "school.logo_updated" });
    return NextResponse.json({ logoUrl: upload.secure_url });
  } catch (error) { console.error("School logo upload failed", error); return NextResponse.json({ error: "Unable to upload school logo." }, { status: 500 }); }
}