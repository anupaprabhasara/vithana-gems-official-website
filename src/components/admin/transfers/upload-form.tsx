"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import type { UploadAnswer } from "@/app/api/admin/imports/route";
import { MAX_TRANSFER_BYTES } from "@/lib/transfer";
import { buttonStyles } from "../../ui/button";
import { Notice } from "../../ui/feedback";
import { TextField } from "../../ui/form";
import { LOST_CONNECTION } from "../media/use-task";

/** Sends one spreadsheet and opens its review. */
export function UploadForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("file");
    if (!(file instanceof File) || !file.name) return setError("Choose a file first.");
    if (file.size > MAX_TRANSFER_BYTES) {
      return setError("The file is larger than 3 MB. Split it.");
    }
    start(async () => {
      setError("");
      const answer = await fetch(`/api/admin/imports?name=${encodeURIComponent(file.name)}`, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: file,
      })
        .then((response) => response.json() as Promise<UploadAnswer>)
        .catch(() => null);
      if (answer?.ok) router.push(`/admin/imports/${answer.id}`);
      else setError(answer?.message ?? LOST_CONNECTION);
    });
  }

  return (
    <form onSubmit={submit} className="flex max-w-xl flex-col items-start gap-4">
      <div className="w-full">
        <TextField
          required
          type="file"
          name="file"
          label="Spreadsheet"
          hint="Excel (.xlsx) or CSV UTF-8, up to 3 MB and 1,000 stones."
          accept=".xlsx,.csv"
        />
      </div>
      <button type="submit" disabled={pending} className={buttonStyles.primary}>
        {pending ? "Checking…" : "Check the file"}
      </button>
      {error && <Notice tone="error" title="The file was not accepted">{error}</Notice>}
    </form>
  );
}
