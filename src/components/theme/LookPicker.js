"use client";

/** Palette and option choices, shared by the school theme, console theme and login designer. */
import { PALETTES } from "@/lib/appearance";

export function PalettePicker({ value, onChange, disabled, name = "palette", legend = "Colours" }) {
  return (
    <fieldset className="look-group" disabled={disabled}>
      <legend>{legend}</legend>
      <div className="look-palettes">
        {PALETTES.map((palette) => (
          <label key={palette.code} className="look-choice">
            <input type="radio" name={name} value={palette.code} checked={value === palette.code} onChange={() => onChange(palette.code)} />
            <span className="look-sample" aria-hidden="true">
              <span style={{ background: `linear-gradient(${palette.from}, ${palette.to})` }}><i style={{ background: palette.mark }} /><i /><i /></span>
              <span style={{ background: palette.page }}><i /><i style={{ background: palette.primary }} /></span>
            </span>
            <strong>{palette.name}</strong>
            <small>{palette.description}</small>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function OptionPicker({ legend, name, options, value, onChange, disabled }) {
  return (
    <fieldset className="look-group" disabled={disabled}>
      <legend>{legend}</legend>
      <div className="look-options">
        {Object.entries(options).map(([code, label]) => (
          <label key={code} className="look-choice">
            <input type="radio" name={name} value={code} checked={value === code} onChange={() => onChange(code)} />{label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
