/**
 * PURE: issued cards as a real Word document (the files inside a .docx).
 *
 * Every card is one Word group of exactly the template's width and height, holding
 * editable text boxes and separate pictures at the positions set in the designer.
 * Positions are in EMU (36,000 to a millimetre), Word's own unit, so nothing is
 * rounded to pixels. The card's look follows .qr-card-issued in globals.css.
 *
 * `measure(text, { size, bold, italic }, font)` gives a text's width in CSS pixels
 * in the "card" font or the "word" font; the browser supplies it.
 */
import { CARD_TEXT_FIELDS, cardColor, cardLabel, cardValue, stampContent } from "./cardContent.js";

const EMU_MM = 36000;
const EMU_PX = 9525; // a CSS pixel is 1/96 inch
const PX_MM = 96 / 25.4;
const A4 = [210, 297];
const MARGIN = 5; // what most printers can print to
const GAP = 5;
/** On every computer with Word; the website's own font is not. */
export const WORD_FONT = "Arial";

/** PURE: how many cards fit on a page, and where the first one starts (mm). */
export function sheetLayout(widthMm, heightMm, layout = "sheet") {
  if (layout === "card") return { pageWidth: widthMm, pageHeight: heightMm, columns: 1, rows: 1, left: 0, top: 0, perPage: 1 };
  const fit = ([pageWidth, pageHeight]) => {
    const columns = Math.max(1, Math.floor((pageWidth - 2 * MARGIN + GAP) / (widthMm + GAP)));
    const rows = Math.max(1, Math.floor((pageHeight - 2 * MARGIN + GAP) / (heightMm + GAP)));
    return {
      pageWidth, pageHeight, columns, rows, perPage: columns * rows,
      left: (pageWidth - columns * widthMm - (columns - 1) * GAP) / 2,
      top: (pageHeight - rows * heightMm - (rows - 1) * GAP) / 2,
    };
  };
  const portrait = fit(A4);
  const landscape = fit([A4[1], A4[0]]);
  return landscape.perPage > portrait.perPage ? landscape : portrait;
}

const escapeXml = (value) => String(value)
  .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
  .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const emu = (px) => Math.round(px * EMU_PX);
const hex = (color) => color.replace("#", "").toUpperCase();
const solid = (color) => `<a:solidFill><a:srgbClr val="${hex(color)}"/></a:solidFill>`;

/** PURE: lines the runs take in a box, breaking between words as Word does. */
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
const halfPoints = (px) => Math.max(2, Math.round(px * 1.5));
const wordSize = (px) => halfPoints(px) / 1.5;

/**
 * PURE: the scale that keeps the text whole inside its box. Word drops a line that
 * does not fit, so text the website would cut off is made smaller instead.
 */
export function fitScale(runs, width, height, lineHeight, measure) {
  const tallest = Math.max(...runs.map((run) => run.size));
  const onCard = countLines(runs, width, measure, "card");
  for (let scale = 1; scale > 0.35; scale -= 0.03) {
    const line = wordSize(tallest * scale) * lineHeight;
    const sized = runs.map((run) => ({ ...run, size: wordSize(run.size * scale) }));
    const room = Math.max(1, Math.floor((height + 0.3) / line));
    const lines = Math.min(onCard, room);
    // 2% spare: Word's own measuring differs slightly from the browser's.
    if (line <= height + 0.3 && countLines(sized, width * 0.98, measure, "word") <= lines) return scale;
  }
  return 0.35;
}

function runXml(run, scale) {
  const size = halfPoints(run.size * scale);
  return `<w:r><w:rPr><w:rFonts w:ascii="${WORD_FONT}" w:hAnsi="${WORD_FONT}" w:eastAsia="${WORD_FONT}" w:cs="${WORD_FONT}"/>`
    + `${run.bold ? "<w:b/><w:bCs/>" : ""}${run.italic ? "<w:i/><w:iCs/>" : ""}${run.strike ? "<w:strike/>" : ""}<w:noProof/>`
    + `<w:color w:val="${hex(run.color)}"/>${run.spacing ? `<w:spacing w:val="${Math.round(run.spacing * 15)}"/>` : ""}`
    + `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>${run.underline ? '<w:u w:val="single"/>' : ""}</w:rPr>`
    + `<w:t xml:space="preserve">${escapeXml(run.text.replace(/\s/g, " "))}</w:t></w:r>`;
}

const xfrm = ({ x, y, width, height, rotation }) => `<a:xfrm${rotation ? ` rot="${Math.round(((rotation + 360) % 360) * 60000)}"` : ""}><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(width)}" cy="${emu(height)}"/></a:xfrm>`;

function roundedRect(box, radius) {
  const adjust = Math.min(50000, Math.round((radius / Math.min(box.width, box.height)) * 100000));
  return `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${adjust}"/></a:avLst></a:prstGeom>`;
}
const plainRect = '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';

/** Draws one card. Returns the group's children, in order from back to front. */
function cardShapes({ template, student, school, images, measure, nextId, picture }) {
  const width = template.widthMm * PX_MM;
  const height = template.heightMm * PX_MM;
  const shapes = [];

  const shape = (name, box, { geometry = plainRect, fill, line, runs, align = "left", lineHeight = 1.15 } = {}) => {
    let text = "";
    if (runs?.length) {
      const scale = fitScale(runs, box.width, box.height, lineHeight, measure);
      const exact = Math.max(20, Math.floor(wordSize(Math.max(...runs.map((run) => run.size)) * scale) * lineHeight * 15));
      text = `<wps:txbx><w:txbxContent><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="${exact}" w:lineRule="exact"/><w:jc w:val="${align}"/></w:pPr>${runs.map((run) => runXml(run, scale)).join("")}</w:p></w:txbxContent></wps:txbx>`;
    }
    shapes.push(`<wps:wsp><wps:cNvPr id="${nextId()}" name="${escapeXml(name)}"/><wps:cNvSpPr${text ? ' txBox="1"' : ""}/><wps:spPr>${xfrm(box)}${geometry}`
      + `${fill ? solid(fill) : "<a:noFill/>"}${line ? `<a:ln w="${emu(line.width)}">${solid(line.color)}${line.dashed ? '<a:prstDash val="dash"/>' : ""}</a:ln>` : "<a:ln><a:noFill/></a:ln>"}</wps:spPr>${text}`
      + '<wps:bodyPr rot="0" vert="horz" wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t" anchorCtr="0"><a:noAutofit/></wps:bodyPr></wps:wsp>');
  };
  const image = (name, box, source, geometry = plainRect) => {
    shapes.push(`<pic:pic><pic:nvPicPr><pic:cNvPr id="${nextId()}" name="${escapeXml(name)}" descr="${escapeXml(name)}"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr>`
      + `<pic:blipFill><a:blip r:embed="${picture(source)}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr>${xfrm(box)}${geometry}</pic:spPr></pic:pic>`);
  };
  /** The largest box of the picture's own shape inside `box`, centred. */
  const contain = (box, source) => {
    const scale = Math.min(box.width / source.width, box.height / source.height);
    const [w, h] = [source.width * scale, source.height * scale];
    return { ...box, x: box.x + (box.width - w) / 2, y: box.y + (box.height - h) / 2, width: w, height: h };
  };

  // The card itself. Lines are drawn on their centre, so it is inset by half a line
  // and the outside edge is exactly the card's size.
  const radius = 2 * PX_MM;
  const body = { x: 0.5, y: 0.5, width: width - 1, height: height - 1 };
  shape("Card", body, { geometry: roundedRect(body, radius - 0.5), fill: template.backgroundColor, line: { width: 1, color: "#d5ddd9" } });
  // The accent bar: the top 3 px of the card, following its rounded corners.
  const bar = { x: 0, y: 0, width, height: 3 };
  const corner = Array.from({ length: 7 }, (_, i) => { const y = 3 - i / 2; return [radius - Math.sqrt(radius ** 2 - (radius - y) ** 2), y]; });
  const outline = [...corner, ...corner.toReversed().map(([x, y]) => [width - x, y])].map(([x, y]) => `<a:pt x="${emu(x)}" y="${emu(y)}"/>`);
  shape("Accent", bar, {
    fill: template.accentColor,
    geometry: `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="${emu(width)}" h="${emu(3)}"><a:moveTo>${outline[0]}</a:moveTo>${outline.slice(1).map((pt) => `<a:lnTo>${pt}</a:lnTo>`).join("")}<a:close/></a:path></a:pathLst></a:custGeom>`,
  });

  // Components are placed inside the card's border: 1 px at the sides and bottom, 3 px on top.
  const [innerWidth, innerHeight] = [width - 2, height - 4];
  for (const element of template.elements) {
    if (!element.visible) continue;
    const { field } = element;
    const box = {
      x: 1 + (element.x / 100) * innerWidth, y: 3 + (element.y / 100) * innerHeight,
      width: (element.width / 100) * innerWidth, height: (element.height / 100) * innerHeight, rotation: element.rotation,
    };
    const color = cardColor(element.color, template);
    const style = { size: element.fontSize, color, bold: element.bold, italic: element.italic, underline: element.underline, strike: element.strikethrough };

    if (CARD_TEXT_FIELDS.has(field)) {
      const part = (text, own) => ({
        ...style, text, size: own?.fontSize ?? style.size, color: own?.color ? cardColor(own.color, template) : color,
        bold: own?.bold ?? style.bold, italic: own?.italic ?? style.italic,
        underline: style.underline || Boolean(own?.underline), strike: style.strike || Boolean(own?.strikethrough),
      });
      const label = element.label.visible ? cardLabel(element, school) : "";
      const value = element.value.visible ? cardValue(element, { template, student, school }) : "";
      const runs = [label && part(label, element.label.style), value && part(value, element.value.style)].filter(Boolean);
      if (runs.length) shape(field, box, { runs, align: element.align, lineHeight: ["title", "full_name"].includes(field) ? 1.05 : 1.15 });
    } else if (field === "photo_url") {
      if (images.photo) image(`Photo of ${student.full_name || "student"}`, box, images.photo, roundedRect(box, 3));
      else {
        shape("Photo", box, { geometry: roundedRect(box, 3), fill: "#e5f0eb" });
        const line = element.fontSize * 1.15;
        shape("Initial", centred(box, line), { runs: [{ ...style, text: (student.full_name || "?").slice(0, 1), color: "#43846a", bold: true }], align: "center" });
      }
    } else if (field === "qr_code") {
      shape("QR background", box, { fill: "#ffffff" });
      image("Verification QR code", contain(box, images.qr), images.qr);
    } else if (field === "school_logo") {
      if (images.logo) image("School logo", contain(box, images.logo), images.logo);
      else {
        shape("Logo", inset(box, 0.5), { line: { width: 1, color, dashed: true } });
        shape("Logo text", centred(box, 8.05), { runs: [{ ...style, text: "LOGO", size: 7 }], align: "center" });
      }
    } else if (field === "clearance_stamp") {
      stamp(element, box, style);
    }
  }

  function stamp(element, box, style) {
    const edge = inset(box, 1);
    shape("Stamp", edge, { geometry: roundedRect(edge, 3), line: { width: 2, color: style.color } });
    const content = stampContent(template, student, school);
    const size = element.fontSize * 0.58;
    const rows = [
      { text: content.department, size: size * 0.75, bold: true, name: "Stamp department" },
      { logo: true, size: 20 },
      { text: content.date, size: size * 0.75, name: "Stamp date" },
      { text: content.verdict, size: size * 1.15, bold: true, spacing: size * 1.15 * 0.04, name: "Stamp verdict" },
    ];
    const inside = inset(box, 4);
    const space = Math.max(0, inside.height - rows.reduce((sum, row) => sum + row.size, 0)) / rows.length;
    let y = inside.y + space / 2;
    for (const row of rows) {
      const area = turned({ x: inside.x, y, width: inside.width, height: row.size }, box);
      if (row.logo) {
        const square = turned({ x: inside.x + (inside.width - 20) / 2, y, width: 20, height: 20 }, box);
        if (images.stampLogo) image("School logo in stamp color", contain(square, images.stampLogo), images.stampLogo);
        else {
          const ring = inset(square, 0.5);
          shape("Stamp ring", ring, { geometry: '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>', line: { width: 1, color: style.color } });
          shape("Stamp initials", centred(square, size * 0.7), { runs: [{ ...style, text: content.initials, size: size * 0.7, bold: true }], align: "center", lineHeight: 1 });
        }
      } else shape(row.name, area, { runs: [{ ...style, ...row, bold: row.bold ?? style.bold }], align: "center", lineHeight: 1 });
      y += row.size + space;
    }
  }
  return shapes.join("");
}

const inset = (box, by) => ({ ...box, x: box.x + by, y: box.y + by, width: Math.max(1, box.width - 2 * by), height: Math.max(1, box.height - 2 * by) });
const centred = (box, height) => ({ ...box, y: box.y + (box.height - height) / 2, height });
/** A part of a rotated component turns around the component's centre, not its own. */
function turned(part, whole) {
  if (!whole.rotation) return part;
  const angle = (whole.rotation * Math.PI) / 180;
  const [cx, cy] = [whole.x + whole.width / 2, whole.y + whole.height / 2];
  const [dx, dy] = [part.x + part.width / 2 - cx, part.y + part.height / 2 - cy];
  return {
    ...part, rotation: whole.rotation,
    x: cx + dx * Math.cos(angle) - dy * Math.sin(angle) - part.width / 2,
    y: cy + dx * Math.sin(angle) + dy * Math.cos(angle) - part.height / 2,
  };
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const RELATIONS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const NAMESPACES = [
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', `xmlns:r="${RELATIONS}"`,
  'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"',
  'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"',
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"', 'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"',
  'xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"', 'xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"',
].join(" ");

/**
 * The document's files, by path. `cards` is [{ student, images }]; an image is
 * { data, extension, width, height }, and the same object is stored only once.
 */
export function cardDocument({ template, school, cards, layout = "sheet", measure }) {
  const sheet = sheetLayout(template.widthMm, template.heightMm, layout);
  const media = new Map();
  const picture = (source) => {
    if (!media.has(source)) media.set(source, media.size + 1);
    return `rIdImage${media.get(source)}`;
  };
  let id = 0;
  const nextId = () => { id += 1; return id; };
  const size = [template.widthMm * EMU_MM, template.heightMm * EMU_MM];

  const group = (card, index) => {
    const x = Math.round((sheet.left + (index % sheet.columns) * (template.widthMm + GAP)) * EMU_MM);
    const y = Math.round((sheet.top + Math.floor(index / sheet.columns) * (template.heightMm + GAP)) * EMU_MM);
    const name = escapeXml(`Card ${card.student.full_name || card.student.student_account_no || ""}`.trim());
    return `<w:r><mc:AlternateContent><mc:Choice Requires="wpg"><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${1024 * (index + 1)}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1">`
      + `<wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${x}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${y}</wp:posOffset></wp:positionV>`
      + `<wp:extent cx="${size[0]}" cy="${size[1]}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${nextId()}" name="${name}"/><wp:cNvGraphicFramePr/>`
      + `<a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"><wpg:wgp><wpg:cNvGrpSpPr/><wpg:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${size[0]}" cy="${size[1]}"/><a:chOff x="0" y="0"/><a:chExt cx="${size[0]}" cy="${size[1]}"/></a:xfrm></wpg:grpSpPr>`
      + `${cardShapes({ template, school, student: card.student, images: card.images, measure, nextId, picture })}</wpg:wgp></a:graphicData></a:graphic></wp:anchor></w:drawing></mc:Choice><mc:Fallback/></mc:AlternateContent></w:r>`;
  };

  // One tiny paragraph a page holds that page's cards, so no blank page can follow.
  const pages = [];
  for (let start = 0; start < cards.length; start += sheet.perPage) {
    pages.push(`<w:p><w:pPr>${start ? "<w:pageBreakBefore/>" : ""}<w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr>${cards.slice(start, start + sheet.perPage).map(group).join("")}</w:p>`);
  }
  const twips = (mm) => Math.round((mm / 25.4) * 1440);
  const section = `<w:sectPr><w:pgSz w:w="${twips(sheet.pageWidth)}" w:h="${twips(sheet.pageHeight)}"${sheet.pageWidth > sheet.pageHeight ? ' w:orient="landscape"' : ""}/>`
    + '<w:pgMar w:top="0" w:right="0" w:bottom="0" w:left="0" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>';

  const files = {
    "word/document.xml": `${XML}<w:document ${NAMESPACES}><w:body>${pages.join("")}${section}</w:body></w:document>`,
    "word/styles.xml": `${XML}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${WORD_FONT}" w:hAnsi="${WORD_FONT}" w:eastAsia="${WORD_FONT}" w:cs="${WORD_FONT}"/><w:sz w:val="20"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`,
    // Compatibility 15 opens it as a current document; pictures keep their full detail.
    "word/settings.xml": `${XML}<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat><w:doNotAutoCompressPictures/></w:settings>`,
    "_rels/.rels": `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RELATIONS}/officeDocument" Target="word/document.xml"/></Relationships>`,
    "[Content_Types].xml": `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>`
      + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>',
  };
  const links = [["rId1", "styles", "styles.xml"], ["rId2", "settings", "settings.xml"]];
  for (const [source, number] of media) {
    const path = `media/image${number}.${source.extension}`;
    files[`word/${path}`] = source.data;
    links.push([`rIdImage${number}`, "image", path]);
  }
  files["word/_rels/document.xml.rels"] = `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${links.map(([key, type, target]) => `<Relationship Id="${key}" Type="${RELATIONS}/${type}" Target="${target}"/>`).join("")}</Relationships>`;
  return files;
}
