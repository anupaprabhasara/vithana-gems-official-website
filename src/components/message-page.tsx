import type { ReactNode } from "react";

/** Single-message layout shared by the home, error and 404 pages. */
export function MessagePage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="shell flex flex-col items-start gap-5 py-20 text-lg lg:py-32">
      <h1 className="max-w-3xl text-5xl leading-none font-medium sm:text-7xl">
        {title}
      </h1>
      {children}
    </div>
  );
}
