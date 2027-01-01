/**
 * Control Center — looks: the console's own theme and the design of the login pages.
 * GET → { console, login } · PUT { console } or { login } → save it
 */
import { NextResponse } from "next/server";
import { clientIp, controlAudit } from "@/lib/control/auth";
import { requireControl } from "@/lib/control/guard";
import { getConsoleTheme, getLoginDesign, saveConsoleTheme, saveLoginDesign } from "@/lib/appearanceStore";

export const runtime = "nodejs";

export async function GET(request) {
  const g = await requireControl(request, "settings.view");
  if (g.res) return g.res;
  const [theme, login] = await Promise.all([getConsoleTheme(), getLoginDesign()]);
  return NextResponse.json({ success: true, console: theme, login });
}

export async function PUT(request) {
  const g = await requireControl(request, "settings.edit");
  if (g.res) return g.res;
  const body = await request.json().catch(() => null);
  const isObject = (value) => value && typeof value === "object" && !Array.isArray(value);
  if (!isObject(body?.console) && !isObject(body?.login)) return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
  try {
    const result = {};
    if (isObject(body.console)) {
      result.console = await saveConsoleTheme(body.console);
      await controlAudit(g.user.id, "console_theme_updated", "platform_settings", result.console, clientIp(request));
    }
    if (isObject(body.login)) {
      result.login = await saveLoginDesign(body.login);
      await controlAudit(g.user.id, "login_design_updated", "platform_settings", result.login, clientIp(request));
    }
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Appearance save failed", error);
    return NextResponse.json({ error: "Unable to save the design." }, { status: 503 });
  }
}
