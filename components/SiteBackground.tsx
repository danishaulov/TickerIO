/** A subtle, static backdrop behind the market and research pages. */
export function SiteBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10"
      style={{background:"radial-gradient(85% 45% at 82% 0%, var(--veil), transparent 82%), var(--bg)"}} />
  );
}
