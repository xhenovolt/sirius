"use client";

import { useState } from "react";

/** A password input with a Show / Hide button. Takes every normal input prop. */
export default function PasswordField(props) {
  const [shown, setShown] = useState(false);
  return (
    <span className="password-field">
      <input {...props} type={shown ? "text" : "password"} autoCapitalize="none" spellCheck={false} />
      <button type="button" onClick={() => setShown((value) => !value)} aria-label={shown ? "Hide password" : "Show password"}>{shown ? "Hide" : "Show"}</button>
    </span>
  );
}
