import test from "node:test";
import assert from "node:assert/strict";

import { cleanLoginDesign, cleanTheme, consoleThemeVars, contrast, DEFAULT_LOGIN_DESIGN, DEFAULT_THEME, PALETTES, schoolThemeCss, schoolThemeVars, SIDEBARS } from "./appearance.js";
import { cleanGreetings, DEFAULT_GREETINGS, greetingFor, ugandaToday } from "./greetings.js";

test("every palette stays readable in all three places it is used", () => {
  const needs = (label, a, b, least) => assert.ok(contrast(a, b) >= least, `${label}: ${contrast(a, b).toFixed(2)} < ${least}`);
  for (const palette of PALETTES) {
    needs(`${palette.code} button`, "#ffffff", palette.primary, 4.5);
    needs(`${palette.code} link on page`, palette.primary, palette.page, 4.5);
    needs(`${palette.code} panel`, "#ffffff", palette.from, 4.5);
    needs(`${palette.code} panel end`, "#ffffff", palette.to, 4.5);
    for (const sidebar of Object.keys(SIDEBARS)) {
      const vars = schoolThemeVars({ palette: palette.code, sidebar });
      for (const ink of ["--side-ink", "--side-muted", "--side-strong", "--side-mark"]) needs(`${palette.code} ${sidebar} ${ink}`, vars[ink], vars["--side-from"], 4.5);
      needs(`${palette.code} ${sidebar} mark`, vars["--side-mark-ink"], vars["--side-mark"], 4.5);
    }
    const [light, dark] = [consoleThemeVars({ palette: palette.code }, false), consoleThemeVars({ palette: palette.code }, true)];
    for (const step of ["500", "600"]) {
      needs(`${palette.code} console button ${step}`, "#ffffff", light[`--color-indigo-${step}`], 4.5);
      needs(`${palette.code} dark console button ${step}`, "#ffffff", dark[`--color-indigo-${step}`], 4.5);
    }
    needs(`${palette.code} console link`, light["--color-indigo-400"], "#ffffff", 4.5);
    needs(`${palette.code} dark console link`, dark["--color-indigo-400"], "#0f172a", 4.5);
  }
});

test("only known looks are kept, and nothing saved can become CSS", () => {
  assert.deepEqual(cleanTheme(null), DEFAULT_THEME);
  assert.deepEqual(cleanTheme("not json"), DEFAULT_THEME);
  assert.deepEqual(cleanTheme({ palette: "constructor", sidebar: "toString", extra: 1 }), DEFAULT_THEME);
  assert.deepEqual(cleanTheme('{"palette":"royal","sidebar":"light"}'), { palette: "royal", sidebar: "light" });
  assert.ok(!schoolThemeCss({ palette: "}</style><script>", sidebar: ";" }).includes("<"));
});

test("a login design is completed from the defaults and its text is trimmed", () => {
  assert.deepEqual(cleanLoginDesign(undefined), DEFAULT_LOGIN_DESIGN);
  const design = cleanLoginDesign({ layout: "card", headline: ` Hi\n${"x".repeat(200)}`, subtext: "", footer: 5 });
  assert.equal(design.layout, "card");
  assert.equal(design.headline.length, 80);
  assert.equal(design.subtext, "");
  assert.equal(design.footer, "");
});

test("greetings follow Uganda's calendar", () => {
  assert.equal(ugandaToday(Date.parse("2026-12-31T21:30:00Z")), "2027-01-01");
  assert.equal(greetingFor("2027-01-01").title, "Happy New Year 2027!");
  assert.equal(greetingFor("2027-10-09").title, "Happy Independence Day, Uganda!");
  assert.equal(greetingFor("2027-03-28").title, "Happy Easter!");
  assert.equal(greetingFor("2027-03-26").title, "A blessed Good Friday");
  assert.equal(greetingFor("2027-03-10").title, "Eid Mubarak!");
  assert.equal(greetingFor("2027-07-14"), null);
});

test("your own message wins, and occasions can be switched off", () => {
  const custom = [{ title: "Term 1 opens", text: "", from: "2027-01-01", to: "2027-01-03" }];
  assert.equal(greetingFor("2027-01-02", cleanGreetings({ on: false, custom })).title, "Term 1 opens");
  assert.equal(greetingFor("2027-01-02", cleanGreetings({ off: ["newYear"] })), null);
  assert.equal(greetingFor("2027-12-25", cleanGreetings({ animate: false })).decor, null);
  assert.deepEqual(cleanGreetings({ off: ["nope", "constructor"], custom: [{ title: "x", from: "2027-02-30", to: "2027-03-01" }, { title: "y", from: "2027-03-02", to: "2027-03-01" }] }), DEFAULT_GREETINGS);
});
