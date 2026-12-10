import Link from "next/link";
import { getSession, hasSchoolPermission } from "@/lib/auth";
import { listSchoolAllowances } from "@/lib/clearance";
import AccessDenied from "@/components/shell/AccessDenied";
import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/shell/EmptyState";
import TemporaryPermissionsClient from "./TemporaryPermissionsClient";

export const dynamic = "force-dynamic";

export default async function ClearanceAllowancesPage() {
  const session = await getSession();
  if (!hasSchoolPermission(session, "clearance.view")) return <AccessDenied />;
  const canManage = hasSchoolPermission(session, "clearance.manage");
  let allowances = [];
  let databaseError = false;
  try {
    allowances = await listSchoolAllowances(session.school_id);
  } catch (error) {
    console.error("Allowances load failed", error);
    databaseError = true;
  }
  return (
    <main className="dashboard settings-page">
      <PageHeader eyebrow="Clearance" title="Temporary permissions" intro="Review students with outstanding balances, set individual deadlines, or grant a filtered cohort a bulk attendance deadline." />
      {databaseError
        ? <EmptyState title="Unable to load temporary permissions.">Please check the database connection and try again.</EmptyState>
        : <>
          <TemporaryPermissionsClient canManage={canManage} />
          <section className="panel active-permissions-panel">
            <div className="panel-heading"><div><p className="eyebrow">Active grants</p><h2>{allowances.length} active individual or bulk permissions</h2></div></div>
            {allowances.length === 0
              ? <p className="settings-help">No active permissions. Grant one from a student profile or use the filtered bulk form above.</p>
              : <div className="clearance-rule-list">
                {allowances.map((allowance) => (
                  <div className="clearance-rule-row" key={allowance.id}>
                    <span>
                      <strong><Link href={`/students/${encodeURIComponent(allowance.student_uid)}`}>{allowance.full_name}</Link></strong>
                      <small>{allowance.class_name || "No class"} · {allowance.stream || "No stream"} · {allowance.student_type || "Type unknown"} · outstanding {allowance.fee_balance} · until {String(allowance.allowed_until).slice(0, 10)} · {allowance.reason}</small>
                      <small>Granted {allowance.granted_at ? new Date(allowance.granted_at).toLocaleDateString() : ""}{allowance.granted_by_name ? ` by ${allowance.granted_by_name}` : ""}</small>
                    </span>
                  </div>
                ))}
              </div>}
          </section>
        </>}
    </main>
  );
}