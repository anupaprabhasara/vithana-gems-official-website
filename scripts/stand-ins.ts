import sharp from "sharp";

// Drawn pictures for development and tests. Each one says what it is, so none
// can pass for a photograph of a stone or for a real laboratory report.

const draw = (body: string) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200"><rect width="1200" height="1200" fill="#f3f5f8"/>${body}</svg>`,
    ),
  )
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 92 })
    .toBuffer();

const line = (y: number, size: number, text: string) =>
  `<text x="600" y="${y}" text-anchor="middle" font-family="sans-serif" font-size="${size}" fill="#46546a">${text}</text>`;

export const standInPhoto = (colour: string, label: string) =>
  draw(
    `<g transform="translate(600 540)" stroke="#fff" stroke-opacity=".55" stroke-width="3"><ellipse rx="410" ry="305" fill="${colour}"/><path fill="#fff" fill-opacity=".18" d="M-210-135H210L290 0 210 135H-210L-290 0z"/><path fill="none" d="M-210-135L-290-215M210-135L290-215M290 0H410M210 135L290 215M-210 135L-290 215M-290 0H-410M0-135V-305M0 135V305"/></g>${line(1000, 44, "Demo stand-in, not a photograph")}${line(1070, 44, label)}`,
  );

export const standInReport = (label: string) =>
  draw(
    `<rect x="150" y="110" width="900" height="980" fill="#fff" stroke="#758197" stroke-width="3"/>${line(420, 64, "DEMO REPORT")}${line(520, 40, "Not a real laboratory document")}${line(640, 40, label)}<rect x="350" y="760" width="500" height="50" fill="#0b1d36"/>${line(870, 32, "Personal details would be covered like this")}`,
  );
