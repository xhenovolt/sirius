import LoginShell from "@/components/auth/LoginShell";
import { getLoginDesign } from "@/lib/appearanceStore";
import { greetingFor, ugandaToday } from "@/lib/greetings";
import LoginForm from "./LoginForm";

// The design and today's greeting are read on every visit.
export const dynamic = "force-dynamic";

export default async function Page() {
  const design = await getLoginDesign();
  return <LoginShell design={design} greeting={greetingFor(ugandaToday(), design.greetings)}><LoginForm /></LoginShell>;
}
