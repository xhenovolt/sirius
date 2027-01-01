import { NextResponse } from "next/server";
import { requireSchoolPermission } from "@/lib/auth";
import { uploadStudentPhoto } from "@/lib/cloudinary";
import { getStudentByUid, updateStudentPhoto } from "@/lib/students";
import { schoolWriteBlock } from "@/lib/schoolWriteGuard";

export const runtime = "nodejs";

export async function POST(request, { params }) {
  const blocked = await schoolWriteBlock();
  if (blocked) return blocked;
  const session = await requireSchoolPermission("students.manage");
  if (!session) return NextResponse.json({ error: "Permission to manage student records is required." }, { status: 403 });
  const { studentUid } = await params;
  const formData = await request.formData();
  const file = formData.get("photo");
  if (!file || typeof file.arrayBuffer !== "function" || !file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "Please choose an image smaller than 5 MB." }, { status: 400 });
  try {
    // The upload overwrites the stored file, so confirm the student belongs to
    // this school first.
    const student = await getStudentByUid(session.school_id, studentUid);
    if (!student) return NextResponse.json({ error: "Student not found." }, { status: 404 });
    const upload = await uploadStudentPhoto(Buffer.from(await file.arrayBuffer()), student.student_uid);
    const updated = await updateStudentPhoto(session.school_id, student.student_uid, upload.secure_url, session, request);
    if (!updated) return NextResponse.json({ error: "Student not found." }, { status: 404 });
    return NextResponse.json({ photoUrl: upload.secure_url });
  } catch (error) {
    console.error("Student photo upload failed", error);
    return NextResponse.json({ error: "Unable to upload student photo. Please try again." }, { status: 500 });
  }
}