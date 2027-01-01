/**
 * The frame around the sign-in, sign-up and recovery forms, drawn from the design
 * chosen in Control Center → Login page. No hooks: the public pages render it on
 * the server and the designer renders it as a live preview.
 */
import { mix, paletteFor } from "@/lib/appearance";

const CONFETTI = ["#ffd76a", "#7fd1ff", "#ff9d8a", "#b6f0a6", "#e3b7ff"];

/** Fixed positions, not random ones: the server and the browser must draw the same. */
function Decor({ kind }) {
  if (kind === "flag") return <div className="login-decor decor-flag" aria-hidden="true" />;
  return (
    <div className={`login-decor decor-${kind}`} aria-hidden="true">
      {Array.from({ length: kind === "lights" ? 16 : 24 }, (_, i) => (
        <i key={i} style={{
          "--x": `${(i * 37 + 5) % 100}%`, "--y": `${(i * 53 + 7) % 96}%`, "--s": `${5 + ((i * 7) % 6)}px`,
          "--t": `${kind === "lights" ? 2 + (i % 4) : 9 + ((i * 5) % 9)}s`, "--d": `-${(i * 11) % 17}s`, "--c": CONFETTI[i % CONFETTI.length],
        }} />
      ))}
    </div>
  );
}

export default function LoginShell({ design, greeting = null, signup = false, preview = false, children }) {
  const palette = paletteFor(design.palette);
  const headline = signup ? design.signupHeadline : design.headline;
  const subtext = signup ? design.signupSubtext : design.subtext;
  const split = design.layout === "split";
  const Frame = preview ? "div" : "main";
  const brand = <div className="login-brand"><span aria-hidden="true">S</span><span>Sirius</span></div>;
  const words = (
    <div className="login-words">
      {greeting && <div className="login-greeting"><strong>{greeting.title}</strong>{greeting.text && <span>{greeting.text}</span>}</div>}
      {headline && <h2>{headline}</h2>}
      {subtext && <p>{subtext}</p>}
    </div>
  );
  const foot = <p className="login-foot">{design.footer || "Sirius by Xhenvolt"}</p>;
  const decor = greeting?.decor && <Decor kind={greeting.decor} />;
  const box = <div className="login-box">{children}</div>;
  return (
    <Frame
      className={`login-shell login-${design.layout}${split && design.side === "right" ? " login-right" : ""}`}
      style={{
        "--background": palette.page, "--primary": palette.primary, "--blue": palette.primary, "--button-mark": palette.mark,
        "--login-from": mix(palette.primary, palette.from, 0.35), "--login-to": palette.to, "--login-mark": palette.mark, "--login-glow": palette.glow,
      }}
    >
      {split ? (
        <div className="login-grid">
          <div className="login-panel">{decor}{brand}{words}{foot}</div>
          <div className="login-side">{box}</div>
        </div>
      ) : (
        <div className="login-grid">{decor}<div className="login-top">{brand}{words}</div>{box}{foot}</div>
      )}
    </Frame>
  );
}
