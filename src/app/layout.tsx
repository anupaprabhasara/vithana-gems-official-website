import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://vithanagems.com"),
  title: { default: "Vithana Gems", template: "%s | Vithana Gems" },
  description:
    "Gemstones from Sri Lanka, for local and international buyers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-navy text-white antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:m-4 focus:bg-white focus:p-3 focus:text-navy"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
