import { getSession, hasSchoolPermission } from "@/lib/auth";
import { getSchoolTheme } from "@/lib/appearanceStore";
import AccessDenied from "@/components/shell/AccessDenied";
import PageHeader from "@/components/shell/PageHeader";
import ThemeForm from "./ThemeForm";

export const dynamic = "force-dynamic";

export default async function ThemePage() {
  const session = await getSession();
  if (!hasSchoolPermission(session, "school.settings.manage")) return <AccessDenied />;
  return (
    <main className="dashboard settings-page">
      <PageHeader eyebrow="Workspace administration" title="Theme" intro="Choose how Sirius looks for everyone at your school. Printed cards keep their own design." />
      <ThemeForm theme={await getSchoolTheme(session.school_id)} />
    </main>
  );
}
