import sharp from "sharp";

// Drawn pictures for development and tests. Each one says what it is, so none
// can pass for a photograph of a stone or for a real laboratory report.

const draw = (body: string, width = 1200, height = 1200) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="#f3f5f8"/>${body}</svg>`,
    ),
  )
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 92 })
    .toBuffer();

const line = (y: number, size: number, text: string, x = 600, colour = "#46546a") =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="sans-serif" font-size="${size}" fill="${colour}">${text}</text>`;

/** What makes a picture recognisable as a sample, also when it is shown small. */
const sampleMark = (x: number, y: number, colour?: string) =>
  `<g font-weight="700" letter-spacing="14">${line(y, 60, "SAMPLE", x + 7, colour)}</g>`;

type Point = [x: number, y: number];

const facet = (points: Point[], fill: string) =>
  `<path fill="${fill}" d="M${points.map((point) => point.map(Math.round).join(" ")).join("L")}z"/>`;

/** The colour, mixed with white above 0 and with dark blue below. From -1 to 1. */
function shade(colour: string, amount: number): string {
  const target = amount > 0 ? [255, 255, 255] : [8, 16, 32];
  const parts = [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16));
  const mixed = parts.map((part, index) =>
    Math.round(part + (target[index] - part) * Math.abs(amount)),
  );
  return `rgb(${mixed.join()})`;
}

/** Half the width and half the height of each outline, seen from the front. */
const outlines = {
  Oval: [400, 300],
  Round: [340, 340],
  Cushion: [350, 325],
  Pear: [285, 370],
  Octagon: [370, 290],
  Cabochon: [370, 300],
} as const;

export type StandInShape = keyof typeof outlines;
const views = ["front", "side", "back"] as const;

const steps = 16;

/** One of 16 points around the stone, at a share of its size. */
function around(shape: StandInShape, step: number, share = 1): Point {
  const [width, height] = outlines[shape];
  const angle = (step / steps) * 2 * Math.PI - Math.PI / 2;
  let [x, y] = [Math.cos(angle), Math.sin(angle)];
  if (shape === "Cushion") {
    const wider = (Math.abs(x) ** 3 + Math.abs(y) ** 3) ** (-1 / 3);
    [x, y] = [x * wider, y * wider];
  }
  // Narrow at the top, round below.
  if (shape === "Pear") x *= y < 0 ? 1 - 0.5 * y * y : 1;
  return [x * width * share, y * height * share];
}

/** Light comes from the upper left. The small change keeps neighbours apart. */
const light = (step: number, strength: number) =>
  -Math.cos(((step - 6) / steps) * 2 * Math.PI) * strength + (step % 2 ? 0.07 : -0.07);

function brilliant(shape: StandInShape, colour: string, back: boolean): string {
  const at = (step: number, share: number) => around(shape, step, share);
  const facets: string[] = [];
  for (let step = 0; step < steps; step += 2) {
    const crown = back ? 0.72 : 0.8;
    const table = back ? 0.3 : 0.56;
    facets.push(
      facet([at(step, 1), at(step + 1, 1), at(step + 1, crown)], shade(colour, light(step, 0.4))),
      facet([at(step + 1, 1), at(step + 2, 1), at(step + 1, crown)], shade(colour, light(step + 1, 0.34))),
      facet([at(step, 1), at(step + 1, crown), at(step, table), at(step - 1, crown)], shade(colour, light(step, 0.52))),
      facet([at(step, table), at(step + 1, crown), at(step + 2, table)], shade(colour, light(step + 1, 0.26) + 0.12)),
      // Inside the table: the facets of the other side, seen through the stone.
      facet([at(step, table), at(step + 1, table * 0.96), [0, 0]], shade(colour, light(step + 8, 0.42))),
      facet([at(step + 1, table * 0.96), at(step + 2, table), [0, 0]], shade(colour, light(step + 9, 0.3) - 0.12)),
    );
  }
  return facets.join("");
}

function stepCut(colour: string, back: boolean): string {
  const [width, height] = outlines.Octagon;
  // Each ring keeps its cut corners. The last one is the table, or the keel behind.
  const rings = (back ? [0, 95, 180, 255] : [0, 60, 120, 165]).map((inset): Point[] => {
    const [x, y, corner] = [width - inset, height - inset, 105 - inset * 0.35];
    return [
      [corner - x, -y], [x - corner, -y], [x, corner - y], [x, y - corner],
      [x - corner, y], [corner - x, y], [-x, y - corner], [-x, corner - y],
    ];
  });
  const tones = [0.42, 0.16, -0.2, -0.34, -0.46, -0.28, 0.06, 0.52];
  const facets = rings.slice(1).flatMap((ring, index) =>
    ring.map((point, side) => {
      const next = (side + 1) % 8;
      const tone = tones[side] * (index === 1 ? 0.6 : 1);
      return facet([rings[index][side], rings[index][next], ring[next], point], shade(colour, tone));
    }),
  );
  const [a, b, c, d, e, f, g, h] = rings[3];
  return (
    facets.join("") +
    facet([a, b, c, d, e, f, g, h], shade(colour, 0.1)) +
    (back ? "" : facet([a, b, [40, 0], [-40, 0], h], shade(colour, -0.22)) + facet([d, e, f, [-40, 0], [40, 0]], shade(colour, 0.3)))
  );
}

/** Domed and without facets. A star stone shows its six rays, others a pale sheen. */
function cabochon(colour: string, star: boolean): string {
  const [width, height] = outlines.Cabochon;
  const dome = [1, 0.93, 0.82].map(
    (share, index) =>
      `<ellipse rx="${width * share}" ry="${height * share}" fill="${shade(colour, [-0.32, -0.12, 0][index])}"/>`,
  );
  const ray = `<path fill="#fff" fill-opacity=".8" d="M0-262L9 0 0 262-9 0z"/>`;
  const glow = star
    ? [0, 60, 120].map((turn) => `<g transform="scale(1.15 .95) rotate(${turn})">${ray}</g>`).join("")
    : `<ellipse cx="-70" cy="-70" rx="190" ry="120" fill="#fff" fill-opacity=".28"/><ellipse cx="-95" cy="-90" rx="95" ry="52" fill="#fff" fill-opacity=".45"/>`;
  return dome.join("") + glow;
}

function side(shape: StandInShape, colour: string): string {
  const [width] = outlines[shape];
  if (shape === "Cabochon") {
    return `<path fill="${shade(colour, -0.12)}" d="M${-width} 120C${-width}-260 ${width}-260 ${width} 120L${width - 40} 165H${40 - width}z"/><path fill="#fff" fill-opacity=".35" d="M-230-30C-170-110-60-145 20-145-50-105-140-55-180 20z"/>`;
  }
  const [top, girdle, keel] = [-190, -60, 270];
  const table = width * 0.56;
  const count = 6;
  const across = (index: number, half: number) => -half + (index / count) * 2 * half;
  const facets: string[] = [];
  for (let index = 0; index < count; index++) {
    const tone = 0.42 - index * 0.13;
    const middle = across(index + 0.5, width);
    const [left, right] = [across(index, width), across(index + 1, width)];
    const [upLeft, upRight] = [across(index, table), across(index + 1, table)];
    facets.push(
      facet([[upLeft, top], [upRight, top], [middle, girdle]], shade(colour, tone + 0.16)),
      facet([[upLeft, top], [middle, girdle], [left, girdle]], shade(colour, tone - 0.06)),
      facet([[upRight, top], [right, girdle], [middle, girdle]], shade(colour, tone)),
      facet([[left, girdle + 16], [middle, girdle + 16], [0, keel]], shade(colour, 0.2 - tone)),
      facet([[middle, girdle + 16], [right, girdle + 16], [0, keel]], shade(colour, tone - 0.22)),
    );
  }
  const edge = facet(
    [[-width, girdle], [width, girdle], [width, girdle + 16], [-width, girdle + 16]],
    shade(colour, 0.55),
  );
  return facets.join("") + edge;
}

function stone(colour: string, shape: StandInShape, view: (typeof views)[number], star = false) {
  if (view === "side") return side(shape, colour);
  if (shape === "Cabochon") {
    // The back of a cabochon is flat and plain.
    return view === "front"
      ? cabochon(colour, star)
      : `<ellipse rx="370" ry="300" fill="${shade(colour, -0.32)}"/><ellipse rx="335" ry="268" fill="${shade(colour, -0.2)}"/>`;
  }
  return shape === "Octagon"
    ? stepCut(colour, view === "back")
    : brilliant(shape, colour, view === "back");
}

/** A drawn stone. The views are in order: front, side, back. */
export const standInPhoto = (
  colour: string,
  label: string,
  { shape = "Oval", view = 0, star = false }: { shape?: StandInShape; view?: number; star?: boolean } = {},
) =>
  draw(
    `<g transform="translate(600 500)">${stone(colour, shape, views[view % views.length], star)}</g>${sampleMark(600, 975)}${line(1045, 40, "Demo stand-in, not a photograph")}${line(1105, 40, label)}`,
  );

const small = (x: number, y: number, size: number, drawn: string, turn = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${drawn}</g>`;

/** Drawn pictures for pages: stones side by side, hill country, a work table. */
const scenes = {
  stones: {
    width: 1200,
    body: () =>
      `<rect width="1200" height="1200" fill="#0b1d36"/><path stroke="#c4a15a" stroke-width="3" d="M120 960H1080"/>${[
        small(330, 300, 0.5, brilliant("Oval", "#27579d", false)),
        small(850, 300, 0.5, brilliant("Round", "#c45c8d", false)),
        small(330, 720, 0.5, stepCut("#23754f", false)),
        small(850, 720, 0.5, brilliant("Cushion", "#d3ab32", false)),
      ].join("")}`,
    dark: true,
  },
  hills: {
    width: 1800,
    body: () =>
      `<rect width="1800" height="1200" fill="#e6ebf2"/><circle cx="1240" cy="330" r="110" fill="#c4a15a"/><path fill="#b4c0d1" d="M0 560L260 400 470 520 760 300 1010 500 1290 380 1560 520 1800 420V1200H0z"/><path fill="#8496b0" d="M0 700L330 560 640 690 930 530 1270 700 1530 590 1800 690V1200H0z"/><path fill="#46546a" d="M0 830C300 700 520 860 830 790S1430 700 1800 840V1200H0z"/><path fill="#0b1d36" d="M0 980C420 850 760 1010 1120 930S1620 900 1800 960V1200H0z"/>`,
    dark: true,
  },
  bench: {
    width: 1800,
    body: () =>
      `<rect y="760" width="1800" height="440" fill="#d5dae2"/><rect x="250" y="700" width="1300" height="130" fill="#fff"/><g fill="none" stroke="#0b1d36"><circle cx="690" cy="470" r="250" stroke-width="34"/><path stroke-width="46" d="M880 660L1010 800"/></g><circle cx="690" cy="470" r="233" fill="#f9fafc"/>${small(690, 470, 0.5, brilliant("Oval", "#27579d", false))}${small(1130, 690, 0.2, side("Round", "#8b2430"))}${small(1330, 690, 0.2, side("Oval", "#d3ab32"))}<path fill="#758197" d="M1210 250L1240 250 1160 640 1142 650zM1080 250L1110 250 1128 650 1112 640z"/><rect x="1080" y="225" width="160" height="40" fill="#46546a"/>`,
    dark: false,
  },
};

export type StandInScene = keyof typeof scenes;

/** A drawn picture for a page of the site. */
export function standInScene(name: StandInScene) {
  const { width, body, dark } = scenes[name];
  const colour = dark ? "#ffffff" : undefined;
  return draw(
    `${body()}${sampleMark(width / 2, 1070, colour)}${line(1130, 40, "Demo stand-in, not a photograph", width / 2, colour)}`,
    width,
  );
}

export const standInReport = (label: string) =>
  draw(
    `<rect x="150" y="110" width="900" height="980" fill="#fff" stroke="#758197" stroke-width="3"/>${line(420, 64, "DEMO REPORT")}${line(520, 40, "Not a real laboratory document")}${line(640, 40, label)}<rect x="350" y="760" width="500" height="50" fill="#0b1d36"/>${line(870, 32, "Personal details would be covered like this")}`,
  );
