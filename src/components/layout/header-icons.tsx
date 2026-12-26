/** The header's own icons, drawn as a pair: one line weight, with a warm fill inside each. Styles: ".hi-" in shack.css. */

/** A lens with a catch of light. On hover it leans in and the glint grows. */
export function SearchGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true" className={className}>
      <g className="hi-lens">
        <circle cx="10.5" cy="10.5" r="6.75" className="hi-fill" />
        <path d="m15.6 15.6 4.9 4.9" strokeWidth="2.4" />
        <path d="M7.1 10.3a3.5 3.5 0 0 1 3.2-3.2" className="hi-glint" />
      </g>
    </svg>
  );
}

/**
 * One drawing for both modes: a sun whose rays fold away as a bite moves in to leave a moon.
 * `mode` is the mode on screen now; the icon shows the one a tap leads to.
 */
export function ThemeGlyph({ mode, className }: { mode: "dark" | "light"; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-shows={mode === "dark" ? "sun" : "moon"} className={className}>
      <mask id="hi-bite" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="#fff" stroke="none" />
        <circle cx="17" cy="7.5" r="7" fill="#000" stroke="none" className="hi-bite" />
      </mask>
      <g mask="url(#hi-bite)">
        <circle cx="12" cy="12" r="8.4" className="hi-disc" />
      </g>
      <g className="hi-rays" strokeWidth="2.1">
        <path d="M12 1.9v1.9M12 20.2v1.9M1.9 12h1.9M20.2 12h1.9M4.86 4.86 6.2 6.2M17.8 17.8l1.34 1.34M4.86 19.14 6.2 17.8M17.8 6.2l1.34-1.34" />
      </g>
      <path d="M18.4 4.2v3.2M16.8 5.8H20" strokeWidth="1.7" className="hi-star" />
    </svg>
  );
}
