"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { Refusal } from "@/lib/enquiry";
import { buttonStyles } from "../ui/button";
import { Notice } from "../ui/feedback";
import { useInteractive } from "./use-enquiry";

/** Hidden from people and screen readers. Programs that fill in everything are caught. */
export function SpamTrap() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
      <label>
        Leave this empty
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

export function RefusalNotice({ refused }: { refused: Refusal | null }) {
  if (!refused) return null;
  const { code, message, problems } = refused;
  if (problems) {
    return (
      <Notice tone="error" title="Please check the form">
        {problems.website ?? "Nothing was sent. The fields to correct are marked."}
      </Notice>
    );
  }
  return (
    <Notice tone="error" title={message}>
      {code === "failed"
        ? "Your details are still here. Please send them again. They will not be recorded twice."
        : "Your details are still here."}
    </Notice>
  );
}

export function SendButton({
  sending,
  disabled = false,
  children,
}: {
  sending: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  const interactive = useInteractive();
  return (
    <button
      type="submit"
      disabled={!interactive || sending || disabled}
      className={`${buttonStyles.primary} self-start`}
    >
      {sending ? "Sending" : children}
    </button>
  );
}

/** Replaces the form, and takes the focus that the form had. */
export function Receipt({
  title,
  reference,
  children,
}: {
  title: string;
  reference: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div ref={box} tabIndex={-1} className="max-w-xl outline-none">
      <Notice tone="success" title={title}>
        <p>
          Your reference is{" "}
          <strong className="font-semibold whitespace-nowrap text-navy">{reference}</strong>.
          Please keep it.
        </p>
        <div className="mt-2">{children}</div>
      </Notice>
    </div>
  );
}
