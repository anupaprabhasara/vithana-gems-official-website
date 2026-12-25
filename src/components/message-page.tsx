import type { ReactNode } from "react";

/** Centred single-message layout shared by the home, error and 404 pages. */
export function MessagePage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center gap-6 px-6 py-16 text-lg"
    >
      <h1 className="font-serif text-4xl text-gold sm:text-6xl">{title}</h1>
      {children}
    </main>
  );
}
