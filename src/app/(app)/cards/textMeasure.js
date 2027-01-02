"use client";

import { WORD_FONT } from "@/lib/cardFit";

let shared = null;

/** Widths of text in CSS pixels, in the website's card font or in Word's. Call it once fonts are loaded. */
export function textMeasure() {
  if (shared) return shared;
  const context = window.document.createElement("canvas").getContext("2d");
  const families = { card: getComputedStyle(window.document.body).fontFamily, word: `${WORD_FONT}, sans-serif` };
  const known = new Map();
  shared = (text, { size, bold, italic, spacing = 0 }, font) => {
    // Width grows evenly with size, so each text is measured only once.
    const key = `${font}|${Boolean(bold)}|${Boolean(italic)}|${text}`;
    if (!known.has(key)) {
      context.font = `${italic ? "italic " : ""}${bold ? 700 : 400} 100px ${families[font]}`;
      known.set(key, context.measureText(text).width / 100);
    }
    return known.get(key) * size + spacing * text.length;
  };
  return shared;
}
