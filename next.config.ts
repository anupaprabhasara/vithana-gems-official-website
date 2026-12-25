import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { publicHosts } from "./src/lib/site";

const unlisted = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

/**
 * What a page may load. Next.js puts its own inline scripts into pages prepared in
 * advance, which cannot carry a nonce, so inline scripts have to stay allowed.
 */
const contentPolicy = (development: boolean, upload = "") =>
  [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `connect-src 'self'${development ? " ws:" : ""}${upload}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

const protection = (development: boolean) => [
  { key: "Content-Security-Policy", value: contentPolicy(development) },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // Browsers ignore this on http, so localhost keeps working.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const settings = (development: boolean): NextConfig => ({
  // Only approved photographs may be resized. Reports and admin files may not.
  images: { localPatterns: [{ pathname: "/photos/**", search: "" }] },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // `next dev` would print the arguments of server actions: the password, codes and notes.
  logging: { serverFunctions: false },
  headers: async () => [
    { source: "/:path*", headers: protection(development) },
    // The administrator's browser sends photographs straight to Vercel Blob.
    {
      source: "/admin/:path*",
      headers: [
        {
          key: "Content-Security-Policy",
          value: contentPolicy(development, " https://vercel.com/api/blob/"),
        },
      ],
    },
    // Previews and test servers stay out of search engines. Only the public address may appear.
    {
      source: "/:path*",
      missing: [{ type: "host", value: `(?:${publicHosts.join("|").replaceAll(".", "\\.")})` }],
      headers: unlisted,
    },
    // Answers for our own pages, and reports, are nothing to search for.
    { source: "/api/:path*", headers: unlisted },
  ],
  // The prompt pack, notes, local data and backups must never reach deployed output.
  outputFileTracingExcludes: {
    "/*": ["./.claude/**/*", "./docs/**/*", "./tests/**/*", "./.local/**/*", "./test-results/**/*"],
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
});

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) return settings(false);
  // Routes named *.dev.tsx or *.dev.ts exist only under `next dev`. A production build
  // does not recognise them, so their code and demo data are never compiled.
  return { ...settings(true), pageExtensions: ["dev.tsx", "dev.ts", "tsx", "ts"] };
}
