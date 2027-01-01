/**
 * What the sign-in page wishes people today. PURE: works from a date, nothing else.
 * Order: a message of your own (Control Center → Login page), then a public holiday
 * or season below, then nothing. Dates are Uganda's. Easter is calculated; the Eids
 * and Ramadan follow the moon, so their dates here can be a day out.
 */
const DAY = 86_400_000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const shift = (date, days) => iso(Date.parse(date) + days * DAY);

export const DEFAULT_GREETINGS = { on: true, animate: true, off: [], custom: [] };
/** Today in Uganda (UTC+3 all year). */
export const ugandaToday = (now = Date.now()) => iso(now + 3 * 3_600_000);

/** Easter Sunday, Gregorian calendar (Meeus/Jones/Butcher). */
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return iso(Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1));
}

/** Expected Eid dates by the Umm al-Qura calendar. A year can hold two of the same Eid. */
function eids(y) {
  const format = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", timeZone: "UTC" });
  // A runtime without that calendar shows none, not wrong ones.
  if (!format.resolvedOptions().calendar.startsWith("islamic")) return [];
  const found = [];
  for (let ms = Date.UTC(y, 0, 1); ms < Date.UTC(y + 1, 0, 1); ms += DAY) {
    const parts = Object.fromEntries(format.formatToParts(ms).map((part) => [part.type, part.value]));
    if (parts.month === "10" && parts.day === "1") found.push(["eidFitr", iso(ms)]);
    if (parts.month === "12" && parts.day === "10") found.push(["eidAdha", iso(ms)]);
  }
  return found;
}

const PARTY = "party", SNOW = "snow", FLAG = "flag", LIGHTS = "lights";
/** id: [name, title, text, decoration] */
const OCCASIONS = {
  newYear: ["New Year", "Happy New Year {year}!", "Wishing your school a year of good health, hard work and great results.", PARTY],
  liberation: ["Liberation Day", "Happy Liberation Day!", "Wishing you a peaceful day.", FLAG],
  luwum: ["Archbishop Janani Luwum Day", "Remembering Archbishop Janani Luwum", "A day to remember his courage and faith.", null],
  women: ["Women's Day", "Happy Women's Day!", "Thank you to every woman and girl who makes our schools better.", PARTY],
  ramadan: ["Start of Ramadan", "Ramadan Kareem", "Wishing you a blessed and peaceful month.", LIGHTS],
  eidFitr: ["Eid al-Fitr", "Eid Mubarak!", "Wishing you and your family a blessed Eid al-Fitr.", LIGHTS],
  goodFriday: ["Good Friday", "A blessed Good Friday", "Wishing you a day of peace and reflection.", null],
  easter: ["Easter", "Happy Easter!", "Wishing you joy, hope and time with the people you love.", LIGHTS],
  labour: ["Labour Day", "Happy Labour Day!", "Thank you to everyone whose work keeps our schools running.", PARTY],
  eidAdha: ["Eid al-Adha", "Eid Mubarak!", "Wishing you and your family a blessed Eid al-Adha.", LIGHTS],
  martyrs: ["Uganda Martyrs' Day", "Happy Uganda Martyrs' Day", "Remembering their faith and courage.", null],
  heroes: ["National Heroes' Day", "Happy National Heroes' Day!", "Every teacher is a hero to somebody.", FLAG],
  independence: ["Independence Day", "Happy Independence Day, Uganda!", "For God and my country.", FLAG],
  christmas: ["Christmas", "Merry Christmas!", "Wishing you a joyful Christmas with family and friends.", SNOW],
  boxing: ["Boxing Day", "Happy Boxing Day!", "We hope your Christmas was a joyful one.", SNOW],
  yearEnd: ["End of the year", "Compliments of the season!", "Thank you for a wonderful year together.", PARTY],
  newYearEve: ["New Year's Eve", "Happy New Year's Eve!", "Thank you for {year}. We look forward to the new year with you.", PARTY],
};
export const OCCASION_NAMES = Object.entries(OCCASIONS).map(([id, [name]]) => ({ id, name }));

/** Every occasion of a year: { id, from, to }. */
function datesOf(year) {
  const day = (monthDay) => `${year}-${monthDay}`;
  const sunday = easter(year);
  const list = [
    ["newYear", day("01-01"), day("01-07")], ["liberation", day("01-26")], ["luwum", day("02-16")], ["women", day("03-08")],
    ["goodFriday", shift(sunday, -2)], ["easter", shift(sunday, -1), shift(sunday, 1)], ["labour", day("05-01")],
    ["martyrs", day("06-03")], ["heroes", day("06-09")], ["independence", day("10-09")], ["christmas", day("12-20"), day("12-25")],
    ["boxing", day("12-26")], ["yearEnd", day("12-27"), day("12-30")], ["newYearEve", day("12-31")],
  ];
  for (const [id, date] of eids(year)) {
    list.push([id, date, shift(date, 2)]);
    if (id === "eidFitr") list.push(["ramadan", shift(date, -30), shift(date, -28)]);
  }
  return list.map(([id, from, to = from]) => ({ id, from, to }));
}

/** The greeting for a date ({ title, text, decor }), or null for an ordinary day. */
export function greetingFor(date, settings = DEFAULT_GREETINGS) {
  const own = settings.custom.find((item) => item.from <= date && date <= item.to);
  if (own) return { title: own.title, text: own.text, decor: settings.animate ? PARTY : null };
  if (!settings.on) return null;
  const length = (item) => Date.parse(item.to) - Date.parse(item.from);
  // Two on one day: the shorter one is the special one (an Eid inside New Year week).
  const [today] = datesOf(Number(date.slice(0, 4)))
    .filter((item) => item.from <= date && date <= item.to && !settings.off.includes(item.id))
    .sort((a, b) => length(a) - length(b));
  if (!today) return null;
  const [, title, text, decor] = OCCASIONS[today.id];
  const fill = (value) => value.replace("{year}", date.slice(0, 4));
  return { title: fill(title), text: fill(text), decor: settings.animate ? decor : null };
}

const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(value)) && iso(Date.parse(value)) === value;
const plain = (value, max) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max) : "");

export function cleanGreetings(raw) {
  const value = raw && typeof raw === "object" ? raw : {};
  return {
    on: value.on !== false,
    animate: value.animate !== false,
    off: Array.isArray(value.off) ? [...new Set(value.off.filter((id) => typeof id === "string" && Object.hasOwn(OCCASIONS, id)))] : [],
    custom: (Array.isArray(value.custom) ? value.custom : []).slice(0, 20)
      .map((item) => ({ title: plain(item?.title, 80), text: plain(item?.text, 200), from: item?.from, to: item?.to }))
      .filter((item) => item.title && isDate(item.from) && isDate(item.to) && item.from <= item.to),
  };
}
