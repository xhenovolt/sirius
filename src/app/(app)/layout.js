import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getSchoolSettings } from "@/lib/students";
import { getMaintenanceNotice } from "@/lib/maintenance";
import { getSubscriptionNotice } from "@/lib/subscriptionAccess";
import { schoolThemeCss } from "@/lib/appearance";
import { getSchoolTheme } from "@/lib/appearanceStore";
import AppShell from "@/components/shell/AppShell";
import { filterNav } from "@/components/shell/nav";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }) {
  const session = await getSession();
  if (!session) redirect("/login");
  let schoolName = "Your school";
  try {
    const school = await getSchoolSettings(session.school_id);
    schoolName = school?.school_name || schoolName;
  } catch {
    // The shell must render even when the school lookup fails; pages surface their own errors.
  }
  const theme = await getSchoolTheme(session.school_id);
  const notices = [await getMaintenanceNotice(), getSubscriptionNotice(session)].filter(Boolean);
  return (
    <>
    <style dangerouslySetInnerHTML={{ __html: schoolThemeCss(theme) }} />
    <AppShell
      operator={session.operator}
      notices={notices}
      nav={filterNav(session)}
      schoolName={schoolName}
      user={{ displayName: session.displayName, email: session.email, isSchoolAdmin: session.isSchoolAdmin }}
    >
      {children}
    </AppShell>
    </>
  );
}