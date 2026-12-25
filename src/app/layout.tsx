import type { Metadata, Viewport } from "next";
import { fontVariables } from "@/fonts";
import { shareDefaults } from "@/lib/seo";
import { siteOrigin } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: { default: "Vithana Gems", template: "%s | Vithana Gems" },
  description:
    "Gemstones from Sri Lanka, for local and international buyers.",
  openGraph: shareDefaults,
};

export const viewport: Viewport = {
  themeColor: "#0b1d36",
  // Lets the navy header reach the screen edges on phones with a notch.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="surface-white font-sans antialiased">{children}</body>
    </html>
  );
}
