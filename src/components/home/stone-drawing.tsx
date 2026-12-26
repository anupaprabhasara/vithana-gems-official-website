/** A corner of the outline (even and odd steps) or of the table, on an oval. */
const at = (step: number, share = 1) => {
  const angle = (step / 16) * 2 * Math.PI;
  return `${Math.round(Math.sin(angle) * 400 * share)} ${Math.round(Math.cos(angle) * -310 * share)}`;
};
const mains = [0, 2, 4, 6, 8, 10, 12, 14];
const ring = (points: string[]) => `M${points.join("L")}z`;

const girdle = ring(mains.flatMap((step) => [at(step), at(step + 1)]));
const table = ring(mains.map((step) => at(step, 0.56)));
const crown = mains
  .map((step) => `M${at(step)}L${at(step + 1, 0.8)}L${at(step, 0.56)}L${at(step - 1, 0.8)}zM${at(step + 1)}L${at(step + 1, 0.8)}`)
  .join("");
const pavilion = mains.map((step) => `M0 0L${at(step + 1, 0.517)}`).join("");

/**
 * The facets of an oval cut, drawn in lines. It stands where the home page has no
 * photograph yet. It shows no real stone and says nothing, so screen readers skip it.
 */
export function StoneDrawing({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-404 -314 808 628"
      fill="none"
      strokeWidth="2"
      strokeLinejoin="round"
      className={className}
    >
      <path stroke="currentColor" strokeOpacity=".35" d={crown + pavilion} />
      <path className="stroke-gold" d={girdle + table} />
    </svg>
  );
}
