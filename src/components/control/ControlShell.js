"use client";

/**
 * Sirius Control Center shell — the Xhenvolt operating console.
 * Session checks hit /api/control-center/auth — never the school session.
 * Colours: src/app/control/control-theme.css and the palette chosen on the Theme page.
 *
 * Navigation: a grouped sidebar on desktop (lg+), a 3-item bottom nav plus a
 * "More" drawer on mobile.
 */
import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { consoleThemeVars } from "@/lib/appearance";
import { canOpenPath, controlCan } from "@/lib/control/permissions";
import { ControlAccessProvider } from "@/components/control/ControlAccess";
import {
  ShieldOff, LayoutDashboard, School, CreditCard, Users, ScrollText,
  Settings, LogOut, Loader2, Monitor, Sun, Moon, Contrast, Menu, X, Database, Palette, LogIn,
} from "@/components/control/icons";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [{ href: "/control/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Schools",
    items: [
      { href: "/control/schools", label: "Schools", icon: School },
      { href: "/control/plans", label: "Plans", icon: CreditCard },
    ],
  },
  {
    label: "Appearance",
    items: [
      { href: "/control/theme", label: "Theme", icon: Palette },
      { href: "/control/login-page", label: "Login page", icon: LogIn },
    ],
  },
  {
    label: "Access & security",
    items: [
      { href: "/control/operators", label: "Operators", icon: Users },
      { href: "/control/sessions", label: "Sessions", icon: Monitor },
      { href: "/control/audit", label: "Audit Log", icon: ScrollText },
      { href: "/control/settings", label: "Platform Settings", icon: Settings },
      { href: "/control/sql", label: "SQL", icon: Database },
    ],
  },
];

// Bottom nav (mobile) surfaces only the highest-traffic destinations;
// everything else lives behind "More".
const MOBILE_PRIMARY_HREFS = ["/control/dashboard", "/control/schools", "/control/plans"];

/** The menu this operator may use: links they cannot open are not shown at all. */
function navFor(user) {
  return NAV_GROUPS
    .map((g) => ({ ...g, items: g.items.filter((i) => canOpenPath(user, i.href) && (!i.perm || controlCan(user, i.perm))) }))
    .filter((g) => g.items.length);
}

/** Active link = the longest matching href, so /control/schools/x does not also light up Schools. */
function activeHref(groups, pathname) {
  let best = null;
  for (const g of groups) for (const i of g.items) if ((pathname === i.href || pathname.startsWith(`${i.href}/`)) && (!best || i.href.length > best.length)) best = i.href;
  return best;
}

function NavLinks({ onNavigate, pathname, groups }) {
  const active = activeHref(groups, pathname);
  return (
    <nav className="p-3 space-y-5">
      {groups.map((group) => (
        <div key={group.label}>
          <div className="px-2 mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{group.label}</div>
          <div className="space-y-0.5">
            {group.items.map(({ href, label, icon: Icon }) => (
              <Link
                key={href} href={href} onClick={onNavigate}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm ${
                  active === href ? "bg-indigo-500/15 text-indigo-300" : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"}`}
              >
                <Icon className="w-4 h-4 shrink-0" /> <span className="truncate">{label}</span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

const THEME_LABELS = { system: "Automatic", light: "Light", dark: "Dark", contrast: "High contrast" };

function Brand() {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span data-mark="" aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-800 text-sm font-extrabold">S</span>
      <span className="min-w-0 leading-tight">
        <span className="block text-sm font-bold tracking-tight">Sirius</span>
        <span className="block truncate text-[11px] text-slate-400">Control Center</span>
      </span>
    </span>
  );
}

export default function ControlShell({ look, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState("loading");
  const [user, setUser] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Control Center theme — persisted per operator.
  const [theme, setTheme] = useState("light");
  // 'system' is resolved to light or dark here, so the CSS needs no media queries.
  const [resolved, setResolved] = useState("light");
  useEffect(() => {
    const saved = typeof localStorage !== "undefined" && localStorage.getItem("sirius_control_theme");
    if (saved && Object.hasOwn(THEME_LABELS, saved)) setTheme(saved);
  }, []);
  useEffect(() => {
    if (theme !== "system") { setResolved(theme); return; }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => setResolved(mq.matches ? "dark" : "light");
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
  const cycleTheme = useCallback(() => {
    setTheme((t) => {
      const order = Object.keys(THEME_LABELS);
      const next = order[(order.indexOf(t) + 1) % order.length];
      try { localStorage.setItem("sirius_control_theme", next); } catch { /* ignore */ }
      return next;
    });
  }, []);

  useEffect(() => { setDrawerOpen(false); }, [pathname]);

  // Signed in without the dashboard (e.g. a support or finance operator): land on
  // the first area they can use rather than on a "no access" panel.
  useEffect(() => {
    if (state !== "authed" || pathname !== "/control/dashboard" || canOpenPath(user, pathname)) return;
    const first = navFor(user).flatMap((g) => g.items)[0]?.href;
    if (first) router.replace(first);
  }, [state, user, pathname, router]);

  const check = useCallback(async () => {
    try {
      const r = await fetch("/api/control-center/auth", { cache: "no-store" });
      const j = await r.json();
      if (j.authenticated) { setUser(j.user); setState("authed"); }
      else {
        setState("anon");
        if (pathname !== "/control") router.replace("/control");
      }
    } catch { setState("anon"); }
  }, [pathname, router]);
  useEffect(() => { check(); }, [check]);

  const logout = useCallback(async () => {
    await fetch("/api/control-center/auth", { method: "DELETE" });
    router.replace("/control");
    setState("anon"); setUser(null);
  }, [router]);

  // The entry page (/control) renders its own setup/login card unauthenticated.
  const frame = {
    "data-theme": resolved, "data-side": look.sidebar,
    // High contrast has fixed colours of its own.
    style: resolved === "contrast" ? undefined : consoleThemeVars(look, resolved === "dark"),
  };
  if (pathname === "/control") return <div {...frame} className="ctl min-h-screen">{children}</div>;

  if (state === "loading") {
    return <div {...frame} className="ctl min-h-screen flex items-center justify-center"><Loader2 className="w-7 h-7 animate-spin text-indigo-400" /></div>;
  }
  if (state === "anon") return null; // redirecting

  const groups = navFor(user);
  const flatNav = groups.flatMap((g) => g.items);
  const firstAllowed = flatNav[0]?.href ?? "/control/sessions";
  // Typed or bookmarked a page outside this operator's permissions: say so
  // instead of rendering a page whose every request would be refused.
  const navItem = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.perm && (pathname === i.href || pathname.startsWith(`${i.href}/`)));
  const blocked = !canOpenPath(user, pathname) || (!!navItem?.perm && !controlCan(user, navItem.perm));
  const roleLabel = user?.role === "XHENVOLT_SUPER_ADMIN" ? "Super admin" : user?.school_scope ? "Limited to some schools" : (user?.role || "").replace("XHENVOLT_", "").toLowerCase();
  const mobilePrimary = MOBILE_PRIMARY_HREFS.map((href) => flatNav.find((i) => i.href === href)).filter(Boolean)
    .concat(flatNav).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3);

  return (
    <div {...frame} className="ctl control-print-area min-h-screen lg:flex">
      {/* Desktop sidebar: brand, grouped links, and who is signed in. */}
      <aside data-surface="sidebar" className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-slate-800 bg-slate-900 lg:flex">
        <Link href={firstAllowed} className="px-4 pb-3 pt-4"><Brand /></Link>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain"><NavLinks pathname={pathname} groups={groups} /></div>
        <div className="border-t border-slate-800 px-4 py-3">
          <p className="truncate text-sm font-medium" title={user?.email}>{user?.name}</p>
          <p className="truncate text-xs text-slate-500 first-letter:uppercase">{roleLabel}</p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
      <header className="no-print sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 backdrop-blur">
        <span className="lg:hidden"><Brand /></span>
        <span className="hidden text-sm font-semibold lg:block">{NAV_GROUPS.flatMap((g) => g.items).find((i) => i.href === activeHref(NAV_GROUPS, pathname))?.label}</span>
        <div className="flex shrink-0 items-center gap-2">
          <button onClick={cycleTheme} title="Change light, dark or high contrast" aria-label={`Display: ${THEME_LABELS[theme]}. Change`}
            className="flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-800 px-2.5 text-xs text-slate-300 hover:bg-slate-800">
            {theme === "system" ? <Monitor className="w-4 h-4" /> : theme === "light" ? <Sun className="w-4 h-4" /> : theme === "contrast" ? <Contrast className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span className="hidden sm:inline">{THEME_LABELS[theme]}</span>
          </button>
          <button onClick={logout} aria-label="Sign out" className="flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-800 px-2.5 text-xs text-slate-300 hover:bg-slate-800"><LogOut className="w-4 h-4" /><span className="hidden sm:inline">Sign out</span></button>
        </div>
      </header>

        <main className="mx-auto min-w-0 max-w-7xl px-4 py-6 pb-24 lg:px-7 lg:pb-8">
          <ControlAccessProvider user={user}>
            {blocked ? (
              <div className="max-w-md mx-auto mt-16 text-center rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
                <ShieldOff className="w-10 h-10 mx-auto text-slate-500" />
                <h1 className="mt-3 text-lg font-semibold">You do not have access to this page</h1>
                <p className="mt-1 text-sm text-slate-400">Contact the SuperAdmin for more clarity.</p>
                <Link href={firstAllowed} className="inline-block mt-5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm text-white">Go to an area you can use</Link>
              </div>
            ) : children}
          </ControlAccessProvider>
        </main>
      </div>

      {/* Mobile bottom nav — 3 highest-traffic links plus "More". */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-800 bg-slate-900/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-4">
          {mobilePrimary.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${activeHref(groups, pathname) === href ? "text-indigo-300" : "text-slate-400"}`}>
              <Icon className="w-5 h-5" /> {label}
            </Link>
          ))}
          <button onClick={() => setDrawerOpen(true)}
            className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${drawerOpen ? "text-indigo-300" : "text-slate-400"}`}>
            <Menu className="w-5 h-5" /> More
          </button>
        </div>
      </nav>

      {/* Mobile "More" drawer — the full grouped nav, off the bottom bar. */}
      {drawerOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <div data-surface="sidebar" className="relative w-72 max-w-[85vw] h-full bg-slate-900 border-l border-slate-800 overflow-y-auto">
            <div className="flex items-center justify-between px-4 h-14 border-b border-slate-800">
              <Brand />
              <button aria-label="Close menu" onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-800"><X className="w-4 h-4" /></button>
            </div>
            <NavLinks pathname={pathname} groups={groups} onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
