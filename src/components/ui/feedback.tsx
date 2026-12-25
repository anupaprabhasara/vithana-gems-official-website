import type { ReactNode } from "react";
import { buttonStyles } from "./button";

/** Inline message. Errors interrupt screen readers; other messages wait. */
export function Notice({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "success" | "error";
  title: string;
  children?: ReactNode;
}) {
  const error = tone === "error";
  return (
    <div
      role={error ? "alert" : "status"}
      className={`flex gap-3 border bg-white p-4 ${error ? "border-danger" : "border-line"}`}
    >
      <span
        aria-hidden="true"
        className={`lozenge mt-2 ${error ? "bg-danger" : tone === "success" ? "bg-navy" : "bg-gold"}`}
      />
      <div className="min-w-0">
        <p className={`font-semibold ${error ? "text-danger" : ""}`}>{title}</p>
        {children && <div className="mt-1 text-slate">{children}</div>}
      </div>
    </div>
  );
}

/** Nothing to show, with a way forward. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-4 border-y border-line py-12">
      <h2 className="text-3xl font-semibold">{title}</h2>
      <div className="max-w-prose text-slate">{children}</div>
      {action}
    </div>
  );
}

/** Something failed to load and may work on a second try. */
export function RetryMessage({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-5">
      <p role="alert">{message}</p>
      <button type="button" onClick={onRetry} className={buttonStyles.primary}>
        Try again
      </button>
    </div>
  );
}
