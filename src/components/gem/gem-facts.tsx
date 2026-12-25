import {
  classificationLabels,
  formatCarats,
  formatMillimetres,
  transparencyLabels,
  treatmentLabels,
  type PublicGem,
} from "@/lib/gem";

/** Every attribute of a stone. A missing fact is stated, never left out. */
export function GemFacts({ gem }: { gem: PublicGem }) {
  const size = (micron: number | null) => micron && formatMillimetres(micron);
  const treatment = gem.treatment && treatmentLabels[gem.treatment];
  const facts: [string, string | number | null][] = [
    ["Category", gem.category?.name ?? null],
    ["Gem type", gem.type],
    ["Weight", gem.caratMilli && formatCarats(gem.caratMilli)],
    ["Length", size(gem.lengthMicron)],
    ["Width", size(gem.widthMicron)],
    ["Depth", size(gem.depthMicron)],
    ["Colour", gem.colour],
    ["Shape", gem.shape],
    ["Cut", gem.cut],
    ["Clarity", gem.clarity],
    ["Transparency", gem.transparency && transparencyLabels[gem.transparency]],
    ["Origin", gem.origin],
    ["Treatment", [treatment, gem.treatmentNote].filter(Boolean).join(". ") || null],
    ["Natural or synthetic", gem.classification && classificationLabels[gem.classification]],
    ["Laboratory report", gem.report && `${gem.report.lab}, ${gem.report.number}`],
  ];
  return (
    <dl className="border-t border-line">
      {facts.map(([label, value]) => (
        <div
          key={label}
          className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 border-b border-line py-2"
        >
          <dt className="text-slate">{label}</dt>
          <dd className="wrap-anywhere">
            {value ?? <span className="text-slate">Not specified</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
