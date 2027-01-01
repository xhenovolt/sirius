import ControlShell from "@/components/control/ControlShell";
import { getConsoleTheme } from "@/lib/appearanceStore";
import "./control-theme.css";

// The console's colours are read on every visit, so pages open in the right ones.
export const dynamic = "force-dynamic";
export const metadata = { title: "Sirius Control Center", robots: { index: false, follow: false } };

export default async function ControlLayout({ children }) {
  return <ControlShell look={await getConsoleTheme()}>{children}</ControlShell>;
}
