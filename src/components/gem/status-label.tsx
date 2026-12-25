import { stockLabels, type StockState } from "@/lib/gem";

const markers: Record<StockState, string> = {
  available: "bg-gold",
  reserved: "border border-navy bg-linear-to-r from-navy from-50% to-white to-50%",
  sold: "border border-navy bg-white",
};

/** The word carries the meaning; the marker only echoes it. */
export function StatusLabel({ stock }: { stock: StockState }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold">
      <span aria-hidden="true" className={`lozenge ${markers[stock]}`} />
      {stockLabels[stock]}
    </span>
  );
}
