/** PURE: where a card's components sit, and how far text must shrink to stay whole. */
export const PX_MM = 96 / 25.4;
/** On every computer with Word; the website's own font is not. */
export const WORD_FONT = "Arial";

export const cardLineHeight = (field) => (["title", "full_name"].includes(field) ? 1.05 : 1.15);

/** The printed card's width inside its border, in CSS pixels. */
export const cardInnerWidth = (template) => template.widthMm * PX_MM - 2;

/** A component's place in CSS pixels. The border is 1 px at the sides and bottom, 3 px on top. */
export function cardBox(element, template) {
  const innerWidth = cardInnerWidth(template);
  const innerHeight = template.heightMm * PX_MM - 4;
  return {
    x: 1 + (element.x / 100) * innerWidth, y: 3 + (element.y / 100) * innerHeight,
    width: (element.width / 100) * innerWidth, height: (element.height / 100) * innerHeight, rotation: element.rotation,
  };
}

/** Lines the runs take in a box, breaking between words. */
export function countLines(runs, width, measure, font) {
  let lines = 1;
  let used = 0;
  for (const run of runs) {
    for (const word of run.text.match(/\s+|\S+/g) || []) {
      const wide = measure(word, run, font);
      if (/^\s/.test(word)) { used += wide; continue; }
      if (used > 0 && used + wide > width) { lines += 1; used = 0; }
      if (wide > width) { const extra = Math.ceil(wide / width) - 1; lines += extra; used = wide - extra * width; } else used += wide;
    }
  }
  return lines;
}

/** Word keeps sizes in half points, so what it shows can differ slightly from the design. */
export const halfPoints = (px) => Math.max(2, Math.round(px * 1.5));
export const wordSize = (px) => halfPoints(px) / 1.5;

/**
 * The scale that keeps the text whole inside its box, for Word or for the card on
 * screen and in print. Never more lines than the design would have at full size.
 */
export function fitScale(runs, width, height, lineHeight, measure, font = "word") {
  const sizeOf = font === "word" ? wordSize : (px) => px;
  const tallest = Math.max(...runs.map((run) => run.size));
  const onCard = countLines(runs, width, measure, "card");
  for (let scale = 1; scale > 0.35; scale -= 0.03) {
    const line = sizeOf(tallest * scale) * lineHeight;
    const sized = runs.map((run) => ({ ...run, size: sizeOf(run.size * scale) }));
    const room = Math.max(1, Math.floor((height + 0.3) / line));
    const lines = Math.min(onCard, room);
    // 2% spare: real layout differs slightly from measured widths.
    if (line <= height + 0.3 && countLines(sized, width * 0.98, measure, font) <= lines) return scale;
  }
  return 0.35;
}
