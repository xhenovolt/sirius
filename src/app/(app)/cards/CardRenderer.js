"use client";

import { useEffect, useState } from "react";
import { cardFields } from "@/lib/cardTemplateSchema";
import { CARD_TEXT_FIELDS, cardColor, cardLabel, cardTextRuns, cardValue, stampContent } from "@/lib/cardContent";
import { cardBox, cardInnerWidth, cardLineHeight, fitScale } from "@/lib/cardFit";
import { textMeasure } from "./textMeasure";

function fieldLabel(key) {
  if (key === "title") return "Title";
  return cardFields.find((field) => field.key === key)?.label || key;
}

/** How much each text must shrink to show whole at the printed size. */
function useTextFit(template, student, school, enabled) {
  const [fit, setFit] = useState({});
  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    const measureAll = () => {
      if (cancelled) return;
      const measure = textMeasure();
      setFit(Object.fromEntries(template.elements
        .filter((element) => element.visible && CARD_TEXT_FIELDS.has(element.field))
        .map((element) => {
          const box = cardBox(element, template);
          // The empty run stands for the component's own text size, which sets the least line height.
          const runs = [{ text: "", size: element.fontSize }, ...cardTextRuns(element, { template, student, school })];
          return [element.field, fitScale(runs, box.width, box.height, cardLineHeight(element.field), measure, "card")];
        })));
    };
    document.fonts.ready.then(measureAll);
    return () => { cancelled = true; };
  }, [template, student, school, enabled]);
  return fit;
}

export default function CardRenderer({
  student,
  school,
  template,
  codes = {},
  previewQr = "",
  designer = false,
  selectedField,
  onSelectField,
  onPointerAction,
  onPointerMove,
  onPointerEnd,
  onElementKeyDown,
  cardRef,
  className = "",
  selectable = false,
  selected = false,
  onToggleSelection,
}) {
  const fit = useTextFit(template, student, school, !designer);

  // Issued cards size text by the card's own width, so a card shown smaller on
  // screen still matches the printed one.
  function textSize(px, field) {
    if (designer) return `${px}px`;
    return `calc(${px * (fit[field] ?? 1)} * 100cqw / ${cardInnerWidth(template)})`;
  }

  function getPartStyle(part, baseColor, field) {
    if (!part) return undefined;
    const color = part.color ? cardColor(part.color, template) : baseColor;
    const decoration = [
      part.underline ? "underline" : "",
      part.strikethrough ? "line-through" : "",
    ].filter(Boolean).join(" ");
    return {
      ...(part.fontSize === undefined ? {} : { fontSize: textSize(part.fontSize, field) }),
      ...(color ? { color } : {}),
      ...(part.bold === undefined ? {} : { fontWeight: part.bold ? 700 : 400 }),
      ...(part.italic === undefined ? {} : { fontStyle: part.italic ? "italic" : "normal" }),
      ...(part.underline !== undefined || part.strikethrough !== undefined
        ? { textDecorationLine: decoration || "none" }
        : {}),
    };
  }

  function renderElementValue(field, element, baseColor) {
    if (CARD_TEXT_FIELDS.has(field)) {
      const label = cardLabel(element, school);
      return (
        <>
          {element.label.visible && label && (
            <span className="card-text-part card-text-label" style={getPartStyle(element.label.style, baseColor, field)}>{label}</span>
          )}
          {element.value.visible && (
            <span className="card-text-part card-text-value" style={getPartStyle(element.value.style, baseColor, field)}>
              {cardValue(element, { template, student, school })}
            </span>
          )}
        </>
      );
    }
    if (field === "school_logo") {
      return school?.logo_url
        ? <img className="card-element-school-logo" src={school.logo_url} alt={`${school.school_name || "School"} logo`} />
        : <span className="card-element-logo-placeholder">LOGO</span>;
    }
    if (field === "photo_url") {
      return student.photo_url
        ? <img className="card-element-photo" src={student.photo_url} alt={`Portrait of ${student.full_name || "student"}`} />
        : <span className="card-element-initial">{(student.full_name || "?").slice(0, 1)}</span>;
    }
    if (field === "qr_code") {
      const code = codes[student.student_uid] || previewQr;
      return code
        ? <img className="card-element-qr" src={code} alt={`Verification QR code for ${student.full_name || "student"}`} />
        : <span className="qr-loading">QR code</span>;
    }
    if (field === "clearance_stamp") {
      const stamp = stampContent(template, student, school);
      const stampLogo = school?.logo_url
        ? <span className="card-stamp-logo" style={{ maskImage: `url("${school.logo_url}")`, WebkitMaskImage: `url("${school.logo_url}")` }} aria-label="School logo in stamp color" />
        : <span className="card-stamp-logo-fallback">{stamp.initials}</span>;
      return (
        <span className="clearance-stamp-content">
          <span className="clearance-stamp-department">{stamp.department}</span>
          {stampLogo}
          <time>{stamp.date}</time>
          <strong>{stamp.verdict}</strong>
        </span>
      );
    }
    return null;
  }

  return (
    <article
      ref={cardRef}
      className={`qr-card ${designer ? "qr-card-editor" : "qr-card-issued"} ${className}`.trim()}
      data-print-selected={selectable ? String(selected) : undefined}
      style={{
        "--card-accent": template.accentColor,
        "--card-background": template.backgroundColor,
        "--card-width": `${template.widthMm}mm`,
        "--card-height": `${template.heightMm}mm`,
        "--card-ratio": `${template.widthMm} / ${template.heightMm}`,
      }}
    >
      {selectable && (
        <label className="card-select-toggle" onClick={(event) => event.stopPropagation()}>
          <input
            type="checkbox"
            checked={selected}
            onChange={(event) => onToggleSelection(student.student_uid, event.target.checked)}
            aria-label={`Select card for ${student.full_name}`}
          />
          <span>{selected ? "Selected" : "Not selected"}</span>
        </label>
      )}
      {template.elements.filter((element) => element.visible).map((element) => {
        const color = cardColor(element.color, template);
        const textDecorationLine = [
          element.underline ? "underline" : "",
          element.strikethrough ? "line-through" : "",
        ].filter(Boolean).join(" ") || "none";
        return (
          <div
            key={element.field}
            data-card-element-field={element.field}
            className={`card-element card-element-${element.field}${designer && selectedField === element.field ? " card-element-selected" : ""}${designer ? " card-element-draggable" : ""}`}
            style={{
              left: `${element.x}%`,
              top: `${element.y}%`,
              width: `${element.width}%`,
              height: `${element.height}%`,
              fontSize: textSize(element.fontSize, element.field),
              transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
              textAlign: element.align,
              color,
              fontWeight: element.bold ? 700 : 400,
              fontStyle: element.italic ? "italic" : "normal",
              textDecorationLine,
            }}
            aria-label={designer ? `${fieldLabel(element.field)}. Drag to move; use arrow keys for precise placement.` : undefined}
            role={designer ? "group" : undefined}
            tabIndex={designer ? 0 : undefined}
            onClick={designer ? () => onSelectField(element.field) : undefined}
            onPointerDown={designer ? (event) => {
              if (!event.target.closest(".designer-resize-handle")) onPointerAction(element.field, event, "move");
            } : undefined}
            onPointerMove={designer ? onPointerMove : undefined}
            onPointerUp={designer ? onPointerEnd : undefined}
            onPointerCancel={designer ? onPointerEnd : undefined}
            onKeyDown={designer ? (event) => onElementKeyDown(element.field, event) : undefined}
          >
            {renderElementValue(element.field, element, color)}
            {designer && selectedField === element.field && (
              <button
                type="button"
                className="designer-resize-handle"
                aria-label={`Resize ${fieldLabel(element.field)}`}
                onPointerDown={(event) => onPointerAction(element.field, event, "resize")}
                onClick={(event) => event.stopPropagation()}
              />
            )}
          </div>
        );
      })}
    </article>
  );
}
