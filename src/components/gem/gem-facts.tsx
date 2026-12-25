import {
  classificationLabels,
  formatCarats,
  formatMillimetres,
  transparencyLabels,
  treatmentLabels,
  type PublicGem,
} from "@/lib/gem";

type Fact = [label: string, value: string | number | null];

/** Every attribute of a stone, in groups. All stones have the same ones in the same order. */
export function gemFacts(gem: PublicGem): { title: string; facts: Fact[] }[] {
  const size = (micron: number | null) => micron && formatMillimetres(micron);
  const treatment = gem.treatment && treatmentLabels[gem.treatment];
  return [
    {
      title: "The stone",
      facts: [
        ["Category", gem.category?.name ?? null],
        ["Gem type", gem.type],
        ["Weight", gem.caratMilli && formatCarats(gem.caratMilli)],
        ["Length", size(gem.lengthMicron)],
        ["Width", size(gem.widthMicron)],
        ["Depth", size(gem.depthMicron)],
      ],
    },
    {
      title: "Appearance",
      facts: [
        ["Colour", gem.colour],
        ["Shape", gem.shape],
        ["Cut", gem.cut],
        ["Clarity", gem.clarity],
        ["Transparency", gem.transparency && transparencyLabels[gem.transparency]],
      ],
    },
    {
      title: "Origin and treatment",
      facts: [
        ["Origin", gem.origin],
        ["Treatment", [treatment, gem.treatmentNote].filter(Boolean).join(". ") || null],
        [
          "Natural or synthetic",
          gem.classification && classificationLabels[gem.classification],
        ],
        ["Laboratory report", gem.report && `${gem.report.lab}, ${gem.report.number}`],
      ],
    },
  ];
}

/** Those that are known, as the page words them. */
export const statedFacts = (gem: PublicGem) =>
  gemFacts(gem)
    .flatMap(({ facts }) => facts)
    .flatMap(([label, value]) => (value ? [{ label, value: String(value) }] : []));

/** A missing fact is stated, never left out. */
export function FactValue({ value }: { value: Fact[1] }) {
  return value ?? <span className="text-slate">Not specified</span>;
}

export function GemFacts({ gem }: { gem: PublicGem }) {
  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-3">
      {gemFacts(gem).map(({ title, facts }) => (
        <section key={title} aria-label={title} className="min-w-0">
          <h2 className="mb-2 text-2xl font-semibold">{title}</h2>
          <dl className="border-t border-line">
            {facts.map(([label, value]) => (
              <div
                key={label}
                className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 border-b border-line py-2"
              >
                <dt className="text-slate">{label}</dt>
                <dd className="wrap-anywhere">
                  <FactValue value={value} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
