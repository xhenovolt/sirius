/** Where looks are kept: schools.theme for a school, platform_settings for the console and the login pages. */
import { queryTenant } from "./dbTenant.js";
import { getSetting, setSetting } from "./control/platform-settings.js";
import { cleanLoginDesign, cleanTheme, DEFAULT_THEME } from "./appearance.js";

/** A look must never stop a page from opening, so any failure means the original. */
export async function getSchoolTheme(schoolId) {
  try {
    const [rows] = await queryTenant(schoolId, "SELECT theme FROM schools WHERE school_id = ? LIMIT 1", [schoolId]);
    return cleanTheme(rows[0]?.theme);
  } catch (error) {
    // The column arrives with migration 018.
    if (error?.code !== "ER_BAD_FIELD_ERROR") console.error("School theme load failed", error);
    return { ...DEFAULT_THEME };
  }
}

export async function saveSchoolTheme(schoolId, raw) {
  const theme = cleanTheme(raw);
  await queryTenant(schoolId, "UPDATE schools SET theme = ? WHERE school_id = ?", [JSON.stringify(theme), schoolId]);
  return theme;
}

export const getConsoleTheme = async () => cleanTheme(await getSetting("console_theme"));
export const getLoginDesign = async () => cleanLoginDesign(await getSetting("login_design"));

export async function saveConsoleTheme(raw) {
  const theme = cleanTheme(raw);
  await setSetting("console_theme", JSON.stringify(theme));
  return theme;
}

export async function saveLoginDesign(raw) {
  const design = cleanLoginDesign(raw);
  await setSetting("login_design", JSON.stringify(design));
  return design;
}
