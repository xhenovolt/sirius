import { NextResponse } from "next/server";
import { authenticate } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { SchoolAccessError } from "@/lib/loginFailure";
import { LoginThrottledError } from "@/lib/loginThrottle";

export async function POST(request) {
  try {
    const { email, password } = await request.json();
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    const user = await authenticate(email, password, request);
    if (!user) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    await recordAuditLog({ session: user, request, action: "login.success", entityType: "user", entityId: String(user.id) });
    return NextResponse.json({ user });
  } catch (error) {
    if (error instanceof LoginThrottledError) {
      return NextResponse.json({ error: error.message }, {
        status: error.status,
        headers: { "Retry-After": String(error.retryAfterSec) },
      });
    }
    if (error instanceof SchoolAccessError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Login failed", error);
    return NextResponse.json({ error: "Unable to sign in. Please try again." }, { status: 503 });
  }
}