/**
 * How Sirius looks: one list of colour palettes used in three separate places.
 *   • each school's own theme            (Settings → Theme, schools.theme)
 *   • the Control Center                 (Control Center → Theme)
 *   • the sign-in, sign-up and recovery pages (Control Center → Login page)
 *
 * PURE: no database, no DOM. Saved values are only ever codes and plain text that
 * pass through the clean… functions, so nothing stored can become CSS or HTML.
 */
import { cleanGreetings, DEFAULT_GREETINGS } from "./greetings.js";

/**
 * primary: buttons and links (white text on it) · from/to: sidebar and sign-in
 * panel (white text on them) · mark: the light accent shown on from/to and in dark
 * mode · page: page background · glow: soft wash behind the sign-in card.
 */
export const PALETTES = [
  { code: "sirius", name: "Sirius", description: "The original green.", primary: "#17694f", from: "#173a2e", to: "#122b22", mark: "#9ee1c7", page: "#f5f7f6", glow: "#e4f1ed" },
  { code: "lakeside", name: "Lakeside", description: "Calm teal for long days of data entry.", primary: "#0f766e", from: "#115e59", to: "#0b3f3c", mark: "#5eead4", page: "#f4f8f8", glow: "#dff3f1" },
  { code: "royal", name: "Royal", description: "Classic school blue.", primary: "#1d4ed8", from: "#1e3a8a", to: "#172554", mark: "#93c5fd", page: "#f5f7fc", glow: "#e3ebfd" },
  { code: "savanna", name: "Savanna", description: "Warm olive on a paper background.", primary: "#4d6b12", from: "#3a5214", to: "#1f3009", mark: "#d9f99d", page: "#faf8f1", glow: "#f0f0d8" },
  { code: "crescent", name: "Crescent", description: "Deep green and gold.", primary: "#14532d", from: "#14532d", to: "#0a2e19", mark: "#facc15", page: "#f7f9f5", glow: "#e6f0e4" },
  { code: "chapel", name: "Chapel", description: "Maroon and stone.", primary: "#7f1d1d", from: "#7f1d1d", to: "#450a0a", mark: "#fecaca", page: "#faf8f6", glow: "#f6e9e5" },
  { code: "violet", name: "Violet", description: "Rich purple.", primary: "#6d28d9", from: "#4c1d95", to: "#2e1065", mark: "#c4b5fd", page: "#f7f5fc", glow: "#ebe4fb" },
  { code: "sunrise", name: "Sunrise", description: "Bright and friendly, for nursery and primary.", primary: "#c2410c", from: "#9a3412", to: "#5c1d0a", mark: "#fed7aa", page: "#fff9f5", glow: "#fdeadd" },
  { code: "ledger", name: "Ledger", description: "Quiet grey for people who live in tables.", primary: "#334155", from: "#1f2937", to: "#0f172a", mark: "#cbd5e1", page: "#f5f6f8", glow: "#e7eaef" },
];
export const SIDEBARS = { colour: "Coloured", dark: "Dark", light: "Light" };
export const LOGIN_LAYOUTS = { split: "Split screen", card: "Centred card", full: "Full colour" };
export const LOGIN_SIDES = { left: "Left", right: "Right" };

export const DEFAULT_THEME = { palette: "sirius", sidebar: "colour" };
export const DEFAULT_LOGIN_DESIGN = {
  palette: "sirius", layout: "split", side: "left",
  headline: "Welcome to Sirius", subtext: "Student identity, clearance and QR cards for your school.",
  signupHeadline: "Bring your school to Sirius", signupSubtext: "Create your account and your school in one step.",
  footer: "", greetings: DEFAULT_GREETINGS,
};

export const paletteFor = (code) => PALETTES.find((palette) => palette.code === code) || PALETTES[0];
const oneOf = (choices, value, fallback) => (typeof value === "string" && Object.hasOwn(choices, value) ? value : fallback);
const knownPalette = (value) => (PALETTES.some((palette) => palette.code === value) ? value : DEFAULT_THEME.palette);

/** The saved JSON or object as a complete theme; anything unknown takes the default. */
export function cleanTheme(raw) {
  const value = asObject(raw);
  return { palette: knownPalette(value.palette), sidebar: oneOf(SIDEBARS, value.sidebar, DEFAULT_THEME.sidebar) };
}

export function cleanLoginDesign(raw) {
  const value = asObject(raw);
  const text = (key, max) => (typeof value[key] === "string"
    ? value[key].replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max)
    : DEFAULT_LOGIN_DESIGN[key]);
  return {
    palette: knownPalette(value.palette),
    layout: oneOf(LOGIN_LAYOUTS, value.layout, DEFAULT_LOGIN_DESIGN.layout),
    side: oneOf(LOGIN_SIDES, value.side, DEFAULT_LOGIN_DESIGN.side),
    headline: text("headline", 80), subtext: text("subtext", 200),
    signupHeadline: text("signupHeadline", 80), signupSubtext: text("signupSubtext", 200),
    footer: text("footer", 200),
    greetings: cleanGreetings(value.greetings),
  };
}

function asObject(raw) {
  let value = raw;
  if (typeof raw === "string") {
    try { value = JSON.parse(raw); } catch { value = null; }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** `share` of a (0 to 1), the rest b. */
export function mix(a, b, share) {
  const [x, y] = [channels(a), channels(b)];
  return `#${x.map((v, i) => Math.round(v * share + y[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}
/** WCAG contrast between two colours, 1 to 21. */
export function contrast(a, b) {
  const luminance = (hex) => {
    const [r, g, bl] = channels(hex).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Sidebar colours for the school workspace, by sidebar style. */
function sidebarVars(palette, style) {
  if (style === "light") {
    return {
      "--side-from": "#ffffff", "--side-to": "#ffffff", "--side-mark": palette.primary, "--side-mark-ink": "#ffffff",
      "--side-strong": palette.primary, "--side-ink": "#475569", "--side-muted": "#64748b",
      "--side-hover": mix(palette.primary, "#ffffff", 0.06), "--side-active": mix(palette.primary, "#ffffff", 0.12), "--side-line": "#e2e8f0",
    };
  }
  const [from, to] = style === "dark" ? ["#1b2126", "#12171b"] : [palette.from, palette.to];
  return {
    "--side-from": from, "--side-to": to, "--side-mark": palette.mark, "--side-mark-ink": palette.to,
    "--side-strong": "#ffffff", "--side-ink": mix("#ffffff", from, 0.82), "--side-muted": mix("#ffffff", from, 0.72),
    "--side-hover": "rgba(255,255,255,.07)", "--side-active": "rgba(255,255,255,.15)", "--side-line": "rgba(255,255,255,.16)",
  };
}

/** CSS variables for the school workspace. */
export function schoolThemeVars(theme) {
  const { palette: code, sidebar } = cleanTheme(theme);
  const palette = paletteFor(code);
  const vars = {
    "--background": palette.page,
    ...sidebarVars(palette, sidebar),
  };
  // The original keeps its dark buttons and blue links.
  return code === "sirius" ? vars : {
    ...vars, "--primary": palette.primary, "--blue": palette.primary, "--deep": palette.from,
    "--button-mark": palette.mark, "--mint": mix(palette.primary, "#ffffff", 0.16),
  };
}

/** `:root{…}` for the school workspace. Every value comes from this file. */
export const schoolThemeCss = (theme) => `:root{${Object.entries(schoolThemeVars(theme)).map(([name, value]) => `${name}:${value}`).join(";")}}`;

/**
 * The Control Center's pages use Tailwind's indigo as their brand colour, so these
 * replace that scale (and the sidebar's colours) inside the console only.
 */
export function consoleThemeVars(theme, dark) {
  const { palette: code, sidebar } = cleanTheme(theme);
  const palette = paletteFor(code);
  const deep = mix(palette.primary, "#000000", 0.82);
  const button = dark ? mix(palette.primary, palette.mark, 0.92) : palette.primary;
  const ink = dark ? palette.mark : palette.primary;
  const [from, to] = sidebar === "dark" ? ["#1b2126", "#12171b"] : [palette.from, palette.to];
  return {
    "--color-indigo-200": dark ? palette.mark : deep, "--color-indigo-300": dark ? palette.mark : deep, "--color-indigo-400": ink,
    "--color-indigo-500": dark ? palette.primary : mix(palette.primary, "#000000", 0.9), "--color-indigo-600": button, "--color-indigo-700": deep,
    "--con-side-from": from, "--con-side-to": to, "--con-side-mark": palette.mark,
  };
}
