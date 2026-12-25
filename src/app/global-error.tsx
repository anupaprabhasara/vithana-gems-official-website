"use client";

import "./globals.css";
import ErrorPage from "./error";

/** Replaces the root layout when the layout itself fails. */
export default function GlobalError(props: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-navy text-white antialiased">
        <title>Something went wrong | Vithana Gems</title>
        <ErrorPage {...props} />
      </body>
    </html>
  );
}
