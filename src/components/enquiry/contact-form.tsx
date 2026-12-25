"use client";

import type { SubmitEvent } from "react";
import { contactProblems, MESSAGE_LENGTH } from "@/lib/enquiry";
import { TextArea, TextField } from "../ui/form";
import { Receipt, RefusalNotice, SendButton, SpamTrap } from "./form-parts";
import { useEnquiry } from "./use-enquiry";

export function ContactForm() {
  const { form, send, sending, refused, problems, forgive, reference } =
    useEnquiry("/api/contact");

  if (reference) {
    return (
      <Receipt title="Your message has been received" reference={reference}>
        The seller will reply to the email address you gave.
      </Receipt>
    );
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(
      Object.fromEntries(new FormData(event.currentTarget)),
      contactProblems,
    );
  }

  return (
    <form
      ref={form}
      // Never puts personal details in an address, even without JavaScript.
      method="post"
      noValidate
      onSubmit={submit}
      onChange={forgive}
      aria-label="Contact"
      className="relative flex max-w-xl flex-col gap-5"
    >
      <TextField label="Your name" name="name" required autoComplete="name" error={problems.name} />
      <TextField
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="email"
        error={problems.email}
      />
      <TextField label="Subject" name="subject" required autoComplete="off" error={problems.subject} />
      <TextArea
        label="Message"
        name="message"
        required
        rows={6}
        maxLength={MESSAGE_LENGTH}
        error={problems.message}
      />
      <SpamTrap />
      <p className="text-slate">Your name and email are used to answer this message.</p>
      <RefusalNotice refused={refused} />
      <SendButton sending={sending}>Send message</SendButton>
    </form>
  );
}
