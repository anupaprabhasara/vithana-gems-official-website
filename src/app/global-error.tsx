"use client";

import "./globals.css";
import { fontVariables } from "@/fonts";
import ErrorPage from "./(site)/error";

/** Replaces the root layout when the layout itself fails. */
export default function GlobalError(props: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="surface-white font-sans antialiased">
        <title>Something went wrong | Vithana Gems</title>
        <main>
          <ErrorPage {...props} />
        </main>
      </body>
    </html>
  );
}
