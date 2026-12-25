import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { publicHosts } from "./src/lib/site";

const unlisted = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  // Only approved photographs may be resized. Reports and admin files may not.
  images: { localPatterns: [{ pathname: "/photos/**", search: "" }] },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  headers: async () => [
    // Previews and test servers stay out of search engines. Only the public address may appear.
    {
      source: "/:path*",
      missing: [{ type: "host", value: `(?:${publicHosts.join("|").replaceAll(".", "\\.")})` }],
      headers: unlisted,
    },
    // Answers for our own pages, and reports, are nothing to search for.
    { source: "/api/:path*", headers: unlisted },
  ],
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
