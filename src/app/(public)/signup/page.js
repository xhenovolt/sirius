import LoginShell from "@/components/auth/LoginShell";
import { getLoginDesign } from "@/lib/appearanceStore";
import SignupForm from "./SignupForm";

// The design and today's greeting are read on every visit.
export const dynamic = "force-dynamic";

export default async function Page() {
  const design = await getLoginDesign();
  return <LoginShell design={design} signup><SignupForm /></LoginShell>;
}
