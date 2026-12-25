"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import type { EnquiryAnswer, FieldProblems, Refusal } from "@/lib/enquiry";

const TIMEOUT = 40_000;

/** Sends one form. What was typed stays in the form until it is saved. */
export function useEnquiry(address: string) {
  const form = useRef<HTMLFormElement>(null);
  const busy = useRef(false);
  /** The last thing sent, so that sending the same again uses the same key. */
  const last = useRef({ content: "", key: "" });
  const [sending, setSending] = useState(false);
  const [refused, setRefused] = useState<Refusal | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  /** Counts failed attempts. Correcting a field must not move the focus. */
  const [attempts, setAttempts] = useState(0);
  const problems: FieldProblems = refused?.problems ?? {};

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [attempts]);

  async function send<T extends object>(
    values: T,
    check: (request: T & { submissionKey: string }) => FieldProblems | null,
  ): Promise<EnquiryAnswer | null> {
    // A second click can arrive before the button is drawn as disabled.
    if (busy.current) return null;
    const content = JSON.stringify(values);
    const key = content === last.current.content ? last.current.key : newKey();
    const request = { ...values, submissionKey: key };
    const problems = check(request);
    if (problems) {
      setRefused({ ok: false, code: "invalid", message: "", problems });
      setAttempts((count) => count + 1);
      return null;
    }

    busy.current = true;
    last.current = { content, key };
    setSending(true);
    const answer = await post(address, request);
    busy.current = false;
    setSending(false);
    setRefused(answer.ok ? null : answer);
    if (answer.ok) setReference(answer.reference);
    else setAttempts((count) => count + 1);
    return answer;
  }

  /** A field being corrected no longer needs its message. */
  function forgive(event: FormEvent<HTMLFormElement>) {
    const { name } = event.target as HTMLInputElement;
    if (!refused?.problems?.[name]) return;
    const problems = { ...refused.problems };
    delete problems[name];
    setRefused(Object.keys(problems).length ? { ...refused, problems } : null);
  }

  return { form, send, sending, refused, problems, forgive, reference };
}

async function post(address: string, request: object): Promise<EnquiryAnswer> {
  try {
    const response = await fetch(address, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const answer = (await response.json()) as EnquiryAnswer;
    if (typeof answer.ok === "boolean") return answer;
  } catch {
    // No connection, no answer in time, or an answer from something else.
  }
  return { ok: false, code: "failed", message: "We could not confirm that this was saved." };
}

/** `crypto.randomUUID` is missing when a phone opens a development address. */
const newKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

const never = () => () => {};

/** False until React runs the page. A form sent earlier would bypass it. */
export const useInteractive = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
