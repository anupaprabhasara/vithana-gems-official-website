import localFont from "next/font/local";

// Both fonts are self-hosted under the SIL Open Font License (see the
// LICENSE files here). Latin characters only; others use the fallbacks. The
// stand-ins, shown until a font has arrived, are in globals.css: Next.js would size
// them by the thinnest weight of a variable font, which the site does not use.

export const displayFont = localFont({
  src: "./cormorant-garamond.woff2",
  weight: "300 700",
  variable: "--font-cormorant",
  adjustFontFallback: false,
  fallback: ["Cormorant Stand-in", "Georgia", "serif"],
});

export const textFont = localFont({
  src: "./source-sans-3.woff2",
  weight: "200 900",
  variable: "--font-source-sans",
  adjustFontFallback: false,
  fallback: ["Source Sans Stand-in", "system-ui", "Arial", "sans-serif"],
});

export const fontVariables = `${displayFont.variable} ${textFont.variable}`;
