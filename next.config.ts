import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

/** Only photographs in this site's own public store may be resized. */
function publicPhotos(): URL[] {
  const token = process.env.BLOB_PUBLIC_READ_WRITE_TOKEN ?? "";
  const store = /^vercel_blob_rw_([A-Za-z0-9]+)_/.exec(token)?.[1].toLowerCase();
  return store
    ? [new URL(`https://${store}.public.blob.vercel-storage.com/photos/**`)]
    : [];
}

const nextConfig: NextConfig = {
  images: { remotePatterns: publicPhotos() },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Clerk otherwise reports usage data from development.
  env: { NEXT_PUBLIC_CLERK_TELEMETRY_DISABLED: "1" },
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
