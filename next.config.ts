import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig: NextConfig = {
  // Only approved photographs may be resized. Reports and admin files may not.
  images: { localPatterns: [{ pathname: "/photos/**", search: "" }] },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // The prompt pack and internal notes must never reach deployed output.
  outputFileTracingExcludes: {
    "/*": ["./.claude/**/*", "./docs/**/*", "./tests/**/*"],
  },
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) return nextConfig;
  // Routes named *.dev.tsx or *.dev.ts exist only under `next dev`. A production build
  // does not recognise them, so their code and demo data are never compiled.
  return { ...nextConfig, pageExtensions: ["dev.tsx", "dev.ts", "tsx", "ts"] };
}
