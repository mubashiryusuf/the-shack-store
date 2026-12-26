/**
 * Stagger for CSS scroll reveal: `style={revealDelay(i)}` on items marked
 * `data-reveal`. Each step starts the item's reveal slightly later as it scrolls in.
 */
export function revealDelay(index: number, maxSteps = 6): React.CSSProperties {
  return { "--reveal-step": Math.min(index, maxSteps) } as React.CSSProperties;
}
