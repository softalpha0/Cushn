/**
 * Logo (DESIGN.md Part A §3.2): lowercase "cushn" in Bricolage Grotesque Bold, −2% letter-spacing,
 * with the "cushion arc": a filled half-circle, flat side down, in `accent`, height ≈ x-height.
 * Purely visual: the link around it carries the accessible name.
 */
export function Wordmark() {
  return (
    <span aria-hidden="true" className="inline-flex items-baseline gap-1.5">
      <svg viewBox="0 0 20 10" className="h-[0.5em] w-auto fill-accent">
        <path d="M0 10 A10 10 0 0 1 20 10 Z" />
      </svg>
      <span className="font-heading text-h1 font-bold tracking-[-0.02em]">cushn</span>
    </span>
  );
}
