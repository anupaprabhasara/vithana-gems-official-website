"use client";

import Link from "next/link";
import { useState } from "react";
import { addNote, moveEnquiry, setFollowUp } from "@/app/admin/(signed-in)/enquiries/actions";
import { changeStock } from "@/app/admin/(signed-in)/gems/actions";
import { enquiryStates } from "@/lib/enquiry";
import { NOTE_LENGTH, stateLabels } from "@/lib/inbox";
import type { EnquiryView, StoneNow } from "@/server/admin/enquiries";
import { StatusLabel } from "../../gem/status-label";
import { actionLinkStyles, buttonStyles } from "../../ui/button";
import { TextArea, TextField } from "../../ui/form";
import { useTask } from "../media/use-task";
import { useUnsavedWarning } from "../use-unsaved-warning";

const Problem = ({ children }: { children: string }) =>
  children ? (
    <p role="alert" className="font-semibold text-danger">
      {children}
    </p>
  ) : null;

type Props = Pick<EnquiryView, "reference" | "revision">;

export function StateControls({
  reference,
  revision,
  kind,
  state,
}: Props & Pick<EnquiryView, "kind" | "state">) {
  const { pending, error, run } = useTask();
  return (
    <div className="flex flex-col items-start gap-4">
      <p role="status" className="text-lg font-semibold">
        {stateLabels[state]}
      </p>
      <div className="flex flex-wrap gap-3">
        {enquiryStates[kind]
          .filter((next) => next !== "new" && next !== state)
          .map((next) => (
            <button
              key={next}
              type="button"
              disabled={pending}
              onClick={() => run(() => moveEnquiry(reference, revision, next))}
              className={buttonStyles.secondary}
            >
              Mark as {stateLabels[next].toLowerCase()}
            </button>
          ))}
      </div>
      <Problem>{error}</Problem>
    </div>
  );
}

/** Winning a request and selling the stone are two separate decisions. */
export function StoneControls({ stone, won }: { stone: StoneNow; won: boolean }) {
  const { pending, error, run } = useTask();
  const { id, reference, revision, stock, publication, price } = stone;
  return (
    <div className="flex flex-col items-start gap-4">
      <p role="status">
        <StatusLabel stock={stock} />
      </p>
      <p>
        {price ? `Now listed at ${price}. ` : ""}
        <Link href={`/admin/gems/${id}`} className={actionLinkStyles}>
          Open {reference}
        </Link>
      </p>
      {won && stock === "sold" && <p>This stone is marked as sold. Nothing more to do here.</p>}
      {won && stock !== "sold" && publication === "archived" && (
        <p>This listing is archived. Restore it before marking the stone as sold.</p>
      )}
      {won && stock !== "sold" && publication !== "archived" && (
        <>
          <p>
            You marked this request as won, but the stone is still{" "}
            {stock === "reserved" ? "reserved" : "open to other visitors"}. Mark it as sold once the
            sale is certain.
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!window.confirm(`Mark ${reference} as sold? Visitors will see this at once.`)) {
                return;
              }
              run(() => changeStock(id, revision, "sold", null));
            }}
            className={buttonStyles.primary}
          >
            Mark {reference} as sold
          </button>
        </>
      )}
      <Problem>{error}</Problem>
    </div>
  );
}

export function FollowUpForm({
  reference,
  revision,
  followUpOn,
  today,
}: Props & Pick<EnquiryView, "followUpOn" | "today">) {
  const { pending, error, run } = useTask();
  const [day, setDay] = useState(followUpOn ?? "");
  // A date that the server changed or cleared replaces the one in the field.
  const [known, setKnown] = useState(followUpOn);
  if (known !== followUpOn) {
    setKnown(followUpOn);
    setDay(followUpOn ?? "");
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(() => setFollowUp(reference, revision, day));
      }}
      className="flex max-w-xs flex-col items-start gap-4"
    >
      <TextField
        required
        type="date"
        label="Follow up on"
        min={today}
        value={day}
        onChange={(event) => setDay(event.target.value)}
      />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={buttonStyles.secondary}>
          Save date
        </button>
        {followUpOn && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setFollowUp(reference, revision, null))}
            className={buttonStyles.secondary}
          >
            Clear date
          </button>
        )}
      </div>
      <Problem>{error}</Problem>
    </form>
  );
}

export function NoteForm({ reference }: Pick<Props, "reference">) {
  const { pending, error, run } = useTask();
  const [text, setText] = useState("");
  useUnsavedWarning(text.trim() !== "");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () => addNote(reference, text),
          () => setText(""),
        );
      }}
      className="flex max-w-xl flex-col items-start gap-4 *:first:w-full"
    >
      <TextArea
        required
        label="New note"
        hint="Only you can see notes. They cannot be changed later."
        maxLength={NOTE_LENGTH}
        value={text}
        readOnly={pending}
        onChange={(event) => setText(event.target.value)}
      />
      <button type="submit" disabled={pending} className={buttonStyles.secondary}>
        Add note
      </button>
      <Problem>{error}</Problem>
    </form>
  );
}
