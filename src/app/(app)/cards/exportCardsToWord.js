"use client";

import { cardDocument, WORD_FONT } from "@/lib/cardDocx";
import { cardColor } from "@/lib/cardContent";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const PX_MM = 96 / 25.4;
/** Pixels drawn for each screen pixel of the card: about 400 dots an inch. */
const DETAIL = 4.2;

async function load(url) {
  // The page may have cached the picture in a form only an <img> can use; ask again then.
  const response = await fetch(url).catch(() => fetch(url, { cache: "reload" }));
  if (!response.ok) throw new Error(`Picture returned ${response.status}`);
  const source = window.document.createElement("img");
  source.src = URL.createObjectURL(await response.blob());
  try {
    await source.decode();
    return source;
  } finally {
    URL.revokeObjectURL(source.src);
  }
}

/** Redrawn as PNG or JPEG, because Word cannot open every format a website can. */
async function draw(width, height, paint, type = "image/png") {
  const canvas = window.document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  paint(context, canvas);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.93));
  if (!blob) throw new Error("Picture could not be prepared");
  return { data: new Uint8Array(await blob.arrayBuffer()), extension: type === "image/png" ? "png" : "jpeg", width: canvas.width, height: canvas.height };
}

/** Cropped to the box from the middle, as on the card. */
function cover(source, width, height) {
  const scale = Math.max(width / source.naturalWidth, height / source.naturalHeight);
  // No larger than the photo's own detail.
  const detail = Math.min(DETAIL, 1 / scale);
  return draw(width * detail, height * detail, (context, canvas) => {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const [w, h] = [source.naturalWidth * scale * detail, source.naturalHeight * scale * detail];
    context.drawImage(source, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  }, "image/jpeg");
}

function whole(source, tint) {
  // An SVG can report no size of its own.
  const [width, height] = [source.naturalWidth || 400, source.naturalHeight || 400];
  const scale = Math.min(1, 800 / Math.max(width, height));
  return draw(width * scale, height * scale, (context, canvas) => {
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    if (!tint) return;
    context.globalCompositeOperation = "source-in";
    context.fillStyle = tint;
    context.fillRect(0, 0, canvas.width, canvas.height);
  });
}

function textMeasure() {
  const context = window.document.createElement("canvas").getContext("2d");
  const families = { card: getComputedStyle(window.document.body).fontFamily, word: `${WORD_FONT}, sans-serif` };
  const known = new Map();
  return (text, { size, bold, italic, spacing = 0 }, font) => {
    const key = `${font}|${size}|${bold}|${italic}|${text}`;
    if (!known.has(key)) {
      context.font = `${italic ? "italic " : ""}${bold ? 700 : 400} ${size}px ${families[font]}`;
      known.set(key, context.measureText(text).width);
    }
    return known.get(key) + spacing * text.length;
  };
}

/**
 * Downloads the cards as an editable Word document at their exact size.
 * Returns how many photos could not be loaded; those cards show an initial.
 */
export async function exportCardsToWord({ students, school, template, codes, fileName, layout }) {
  if (!students.length) throw new Error("Select at least one card to export.");
  const { default: JSZip } = await import("jszip");
  await window.document.fonts.ready;

  const element = (field) => template.elements.find((item) => item.field === field && item.visible);
  const photoBox = element("photo_url");
  const stamp = element("clearance_stamp");
  const logo = school?.logo_url && (element("school_logo") || stamp) ? await load(school.logo_url) : null;
  const shared = {
    logo: logo && element("school_logo") ? await whole(logo) : null,
    stampLogo: logo && stamp ? await whole(logo, cardColor(stamp.color, template)) : null,
  };

  let missingPhotos = 0;
  const cards = new Array(students.length);
  let next = 0;
  async function prepare() {
    while (next < students.length) {
      const index = next;
      next += 1;
      const student = students[index];
      if (!codes[student.student_uid]) throw new Error("A QR code is not ready");
      const images = { ...shared, qr: await whole(await load(codes[student.student_uid])), photo: null };
      if (photoBox && student.photo_url) {
        try {
          images.photo = await cover(
            await load(student.photo_url),
            (photoBox.width / 100) * (template.widthMm * PX_MM - 2), (photoBox.height / 100) * (template.heightMm * PX_MM - 4),
          );
        } catch {
          missingPhotos += 1;
        }
      }
      cards[index] = { student, images };
    }
  }
  await Promise.all(Array.from({ length: 6 }, prepare));

  const zip = new JSZip();
  const files = cardDocument({ template, school, cards, layout, measure: textMeasure() });
  for (const [path, content] of Object.entries(files)) zip.file(path, content, { createFolders: false });
  const url = URL.createObjectURL(await zip.generateAsync({ type: "blob", mimeType: DOCX, compression: "DEFLATE" }));
  const link = window.document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return { missingPhotos };
}
