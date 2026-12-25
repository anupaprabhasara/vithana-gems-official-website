import type { StockState } from "@/lib/gem";

const states: Record<StockState, { label: string; marker: string }> = {
  available: { label: "Available", marker: "bg-gold" },
  reserved: {
    label: "Reserved",
    marker: "border border-navy bg-linear-to-r from-navy from-50% to-white to-50%",
  },
  sold: { label: "Sold", marker: "border border-navy bg-white" },
};

/** The word carries the meaning; the marker only echoes it. */
export function StatusLabel({ stock }: { stock: StockState }) {
  const { label, marker } = states[stock];
  return (
    <span className="inline-flex items-center gap-2 font-semibold">
      <span aria-hidden="true" className={`lozenge ${marker}`} />
      {label}
    </span>
  );
}
