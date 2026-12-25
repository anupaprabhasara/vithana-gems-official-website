"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  changeStock,
  duplicateGem,
  setPublication,
} from "@/app/admin/(signed-in)/gems/actions";
import { stockMoves, type PublicationState, type StockState } from "@/lib/gem";
import type { SavedGem } from "@/lib/gem-form";
import type { Problem } from "@/server/operations";
import { StatusLabel } from "../../gem/status-label";
import { buttonStyles, textLinkStyles } from "../../ui/button";
import { SelectField, TextField } from "../../ui/form";
import { useTask } from "../media/use-task";

type Props = {
  id: string;
  saved: SavedGem;
  /** The editor holds changes that must be saved or undone first. */
  blocked: boolean;
};

const Blocked = () => (
  <p className="text-slate">Save or undo your changes above before using these buttons.</p>
);
const Refusal = ({ children }: { children: ReactNode }) =>
  children ? (
    <p role="alert" className="font-semibold text-danger">
      {children}
    </p>
  ) : null;

const summaries: Record<PublicationState, string> = {
  draft: "This is a private draft. Visitors cannot see it.",
  published: "This listing is published. Visitors can see it.",
  archived:
    "This listing is archived. Visitors cannot see it, and it cannot be edited until you restore it.",
};

export function PublicationControls({ id, saved, problems, blocked }: Props & { problems: Problem[] }) {
  const { pending, error, run } = useTask();
  const [done, setDone] = useState("");
  const state = saved.publication;
  const change = (to: PublicationState, message: string) => () =>
    run(
      () => setPublication(id, saved.revision, to),
      () => setDone(message),
    );
  const disabled = pending || blocked;

  return (
    <section
      aria-label="Listing"
      className="flex flex-col items-start gap-4 border border-line bg-mist p-5"
    >
      <p role="status" className="font-semibold">
        {done} {summaries[state]}
      </p>
      {state === "draft" && problems.length > 0 && (
        <div>
          <p>Still needed before you can publish:</p>
          <ul aria-label="Needed to publish" className="list-disc pl-5">
            {problems.map(({ field, message }) => (
              <li key={field}>{message}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {state === "draft" && (
          <button
            type="button"
            disabled={disabled || problems.length > 0}
            onClick={change("published", "Done.")}
            className={buttonStyles.primary}
          >
            Publish
          </button>
        )}
        {state === "published" && (
          <button
            type="button"
            disabled={disabled}
            onClick={change("draft", "Done.")}
            className={buttonStyles.secondary}
          >
            Unpublish
          </button>
        )}
        {state === "archived" ? (
          <button
            type="button"
            disabled={disabled}
            onClick={change("draft", "Restored.")}
            className={buttonStyles.primary}
          >
            Restore as draft
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              if (window.confirm(`Archive ${saved.reference}? Visitors will no longer see it.`)) {
                change("archived", "Done.")();
              }
            }}
            className={buttonStyles.secondary}
          >
            Archive
          </button>
        )}
        <Link
          href={`/admin/gems/${id}/preview`}
          className={`${textLinkStyles} inline-flex min-h-11 items-center`}
        >
          Preview
        </Link>
      </div>
      {blocked && <Blocked />}
      <Refusal>{error}</Refusal>
    </section>
  );
}

const moveLabels: Record<StockState, string> = {
  available: "Release: available again",
  reserved: "Mark as reserved",
  sold: "Mark as sold",
};

export function StockControls({ id, saved, blocked }: Props) {
  const { pending, error, run } = useTask();
  const [to, setTo] = useState<StockState>("available");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const { stock, revision, reference } = saved;
  const disabled = pending || blocked;

  if (saved.publication === "archived") return <StatusLabel stock={stock} />;
  return (
    <div className="flex flex-col items-start gap-4">
      <p role="status">
        <StatusLabel stock={stock} />
      </p>
      {stock !== "sold" ? (
        <div className="flex flex-wrap gap-3">
          {stockMoves[stock].map((next) => (
            <button
              key={next}
              type="button"
              disabled={disabled}
              onClick={() => {
                if (next === "sold" && !window.confirm(`Mark ${reference} as sold?`)) return;
                run(() => changeStock(id, revision, next, null));
              }}
              className={buttonStyles.secondary}
            >
              {moveLabels[next]}
            </button>
          ))}
        </div>
      ) : (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">
            Correct a mistaken sale
          </summary>
          <div className="flex max-w-xl flex-col gap-5">
            <SelectField
              label="Correct availability"
              value={to}
              onChange={(event) => setTo(event.target.value as StockState)}
              options={[
                { value: "available", label: "Available" },
                { value: "reserved", label: "Reserved" },
              ]}
            />
            <TextField
              required
              label="What went wrong"
              hint="Kept in the private history."
              value={reason}
              maxLength={300}
              onChange={(event) => setReason(event.target.value)}
            />
            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="mt-0.5 size-5 flex-none accent-navy"
              />
              I confirm that this stone was not sold.
            </label>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                run(
                  () => changeStock(id, revision, to, { reason, confirmed }),
                  () => {
                    setReason("");
                    setConfirmed(false);
                  },
                )
              }
              className={buttonStyles.secondary}
            >
              Correct availability
            </button>
          </div>
        </details>
      )}
      {blocked && <Blocked />}
      <Refusal>{error}</Refusal>
    </div>
  );
}

export function DuplicateControl({ id, blocked }: Pick<Props, "id" | "blocked">) {
  const router = useRouter();
  const { pending, error, run } = useTask();
  const [reference, setReference] = useState("");
  return (
    <div className="flex max-w-xl flex-col items-start gap-4">
      <TextField
        required
        label="Reference of the new gem"
        value={reference}
        maxLength={40}
        autoCapitalize="characters"
        autoComplete="off"
        onChange={(event) => setReference(event.target.value)}
      />
      <button
        type="button"
        disabled={pending || blocked}
        onClick={() =>
          run(async () => {
            const result = await duplicateGem(id, reference);
            if (result.ok) router.push(`/admin/gems/${result.value}`);
            return result;
          }, () => setReference(""))
        }
        className={buttonStyles.secondary}
      >
        Duplicate as new draft
      </button>
      {blocked && <Blocked />}
      <Refusal>{error}</Refusal>
    </div>
  );
}
