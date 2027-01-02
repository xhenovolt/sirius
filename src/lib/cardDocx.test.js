import test from "node:test";
import assert from "node:assert/strict";

import { cardDocument, sheetLayout } from "./cardDocx.js";
import { countLines, fitScale } from "./cardFit.js";
import { clearanceCardPresets, defaultCardTemplate } from "./cardTemplateSchema.js";

const measure = (text, { size }) => text.length * size * 0.55;
const picture = (extension = "png") => ({ data: new Uint8Array([1]), extension, width: 100, height: 100 });
const logo = picture();
const card = (student = {}) => ({
  student: { full_name: "OKELLO & SONS <JR>", student_account_no: "05-1", class_name: "S1", stream: "A", fee_balance: "0", clearance_verdict: "CLEARED", ...student },
  images: { qr: picture(), photo: picture("jpeg"), logo, stampLogo: null },
});
const permanent = clearanceCardPresets[1].template;
const build = (options = {}) => cardDocument({ template: permanent, school: { school_name: "Jinja PSS" }, cards: [card(), card()], measure, ...options });
const numbers = (xml, pattern) => [...xml.matchAll(pattern)].map((match) => match.slice(1).map(Number));

test("every card is exactly the template's size, in Word's own units", () => {
  const xml = build()["word/document.xml"];
  assert.deepEqual(numbers(xml, /<wp:extent cx="(\d+)" cy="(\d+)"/g), [[107 * 36000, 55 * 36000], [107 * 36000, 55 * 36000]]);
  assert.equal(numbers(xml, /<a:chExt cx="(\d+)" cy="(\d+)"/g)[0][0], 107 * 36000);
});

test("components sit where the designer put them and stay inside the card", () => {
  const xml = build({ cards: [card()] })["word/document.xml"];
  const title = permanent.elements.find((element) => element.field === "title");
  const [x, y] = numbers(xml, /name="title"\/>.*?<a:off x="(\d+)" y="(\d+)"/g)[0];
  const px = 96 / 25.4;
  assert.ok(Math.abs(x / 9525 - (1 + title.x / 100 * (107 * px - 2))) < 0.01);
  assert.ok(Math.abs(y / 9525 - (3 + title.y / 100 * (55 * px - 4))) < 0.01);
  for (const [left, top, width, height] of numbers(xml, /<a:off x="(\d+)" y="(\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"/g)) {
    assert.ok(left + width <= 107 * 36000 + 1 && top + height <= 55 * 36000 + 1);
  }
});

test("text stays editable, and names with special characters are safe", () => {
  const xml = build({ cards: [card({ full_name: "A & <B>\u0001" })] })["word/document.xml"];
  assert.match(xml, /<w:t xml:space="preserve">A &amp; &lt;B&gt;<\/w:t>/);
  assert.match(xml, />FEES CLEARANCE CARD</);
  assert.match(xml, />CLEARED</);
});

test("A4 pages take as many cards as fit, and a card page is the card", () => {
  const sheet = sheetLayout(107, 55);
  assert.deepEqual([sheet.pageWidth, sheet.columns, sheet.rows], [297, 2, 3]);
  assert.deepEqual([sheetLayout(90, 55).pageWidth, sheetLayout(90, 55).perPage], [297, 9]);
  for (const [w, h] of [[50, 30], [86, 54], [107, 55], [150, 100], [150, 30]]) {
    const s = sheetLayout(w, h);
    assert.ok(s.left >= 5 && s.top >= 5 && s.columns * w + (s.columns - 1) * 5 + 2 * s.left <= s.pageWidth + 0.01);
  }
  const files = build({ cards: Array.from({ length: 7 }, () => card()) });
  assert.equal(files["word/document.xml"].match(/<w:pageBreakBefore\/>/g).length, 1);
  const single = build({ layout: "card" })["word/document.xml"];
  assert.deepEqual(numbers(single, /<w:pgSz w:w="(\d+)" w:h="(\d+)"/g), [[6066, 3118]]);
  assert.match(single, /w:orient="landscape"/);
});

test("shared pictures are stored once and every link has a file", () => {
  const files = build();
  const rels = [...files["word/_rels/document.xml.rels"].matchAll(/Target="([^"]+)"/g)].map((match) => `word/${match[1]}`);
  assert.ok(rels.every((path) => files[path]));
  assert.equal(rels.filter((path) => path.includes("media/")).length, 5);
});

test("text that would be cut off is made smaller", () => {
  const runs = [{ text: "NAKATO PROSSY MARGARET", size: 11 }];
  assert.equal(countLines(runs, 1000, measure, "word"), 1);
  assert.equal(countLines(runs, 100, measure, "word"), 2);
  assert.equal(fitScale(runs, 1000, 14, 1.05, measure), 1);
  const scale = fitScale(runs, 100, 14, 1.05, measure);
  const size = Math.round(11 * scale * 1.5) / 1.5; // the half-point size Word uses
  assert.ok(scale < 1 && countLines([{ ...runs[0], size }], 98, measure, "word") * size * 1.05 <= 14.3);
});

test("printed cards shrink the same way, in the website's own font", () => {
  const runs = [{ text: "Type: ", size: 9 }, { text: "BOARDING", size: 9 }];
  assert.equal(fitScale(runs, 200, 12, 1.15, measure, "card"), 1);
  const scale = fitScale(runs, 60, 12, 1.15, measure, "card");
  assert.ok(scale < 1 && scale > 0.35);
  assert.equal(countLines(runs.map((run) => ({ ...run, size: run.size * scale })), 60, measure, "card"), 1);
});

test("cards without a photo or logo still export", () => {
  const plain = card(); plain.images = { qr: picture(), photo: null, logo: null, stampLogo: null };
  assert.match(build({ cards: [plain] })["word/document.xml"], />LOGO</);
  assert.ok(build({ template: defaultCardTemplate, cards: [plain] })["word/document.xml"].includes(">Student identity<"));
});
