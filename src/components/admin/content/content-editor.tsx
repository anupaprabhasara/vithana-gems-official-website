"use client";

import Link from "next/link";
import { startTransition, useEffect, useRef, useState, useTransition } from "react";
import * as actions from "@/app/admin/(signed-in)/content/actions";
import {
  changedFields,
  contentFieldLabels,
  contentStateLabels,
  type AnyContent,
  type ContentKey,
  type ContentProblem,
  type SavedContent,
} from "@/lib/content";
import type { ContentEditorData } from "@/server/admin/content";
import { actionLinkStyles, buttonStyles } from "../../ui/button";
import { Notice } from "../../ui/feedback";
import { LOST_CONNECTION } from "../media/use-task";
import { useUnsavedWarning } from "../use-unsaved-warning";
import { ContentFields } from "./fields";

type Edits = Record<string, unknown>;

/** Holds the changes to one item until they are saved as its draft. */
export function ContentEditor({
  contentKey,
  loaded,
}: {
  contentKey: ContentKey;
  loaded: ContentEditorData;
}) {
  const root = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLDivElement>(null);
  const [pending, start] = useTransition();
  /** The newest version an action returned. The page itself may be newer. */
  const [returned, setReturned] = useState<SavedContent | null>(null);
  const saved = returned && returned.revision > loaded.saved.revision ? returned : loaded.saved;
  /** The version the edits below were made on. */
  const [base, setBase] = useState(saved);
  const [edits, setEdits] = useState<Edits>({});
  const [conflict, setConflict] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [problems, setProblems] = useState<ContentProblem[]>([]);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  /** The field to go to, or "" for the message. An object, so it can repeat. */
  const [focus, setFocus] = useState<{ field: string } | null>(null);
  useEffect(() => {
    if (!focus || pending) return;
    // The first wrong field on the page, which need not be the first one checked.
    const find = (selector: string) => root.current?.querySelector<HTMLElement>(selector);
    const field = focus.field && (find("[aria-invalid=true]") ?? find(`[name="${focus.field}"]`));
    (field || status.current)?.focus();
  }, [focus, pending]);

  // The page may arrive with a newer version while nothing is being saved.
  if (!pending && !conflict && saved.revision > base.revision) {
    if (Object.keys(edits).length) setConflict(true);
    else setBase(saved);
  }

  const values = { ...base.values, ...edits } as AnyContent;
  const dirty = Object.keys(edits).length > 0;
  useUnsavedWarning(dirty);

  function set(field: string, value: unknown) {
    const next = { ...edits, [field]: value };
    const old = (base.values as Edits)[field];
    if (JSON.stringify(value) === JSON.stringify(old)) delete next[field];
    setEdits(next);
    // A message below this field may belong to an entry that has moved.
    setProblems(
      problems.filter((problem) => problem.field !== field && !problem.field.startsWith(`${field}.`)),
    );
    setMessage(null);
    setConfirmed(false);
  }

  function run(work: () => Promise<actions.ContentResult>, done: string) {
    if (pending || conflict) return;
    start(async () => {
      const result = await work().catch(() => null);
      startTransition(() => {
        setProblems([]);
        setConfirmed(false);
        if (!result) return setMessage({ error: true, text: LOST_CONNECTION });
        if (!result.ok) {
          if (result.current) {
            setReturned(result.current);
            setMessage(null);
            // Without edits of one's own there is nothing to choose between.
            if (dirty) setConflict(true);
            else {
              setBase(result.current);
              setMessage({
                error: true,
                text: "This was changed elsewhere, so nothing was done. Here is the newest version.",
              });
            }
            return setFocus({ field: "" });
          }
          setProblems(result.problems);
          setMessage({ error: true, text: result.message });
          return setFocus({ field: result.problems[0]?.field ?? "" });
        }
        setEdits({});
        setReturned(result.value);
        setBase(result.value);
        setMessage({ error: false, text: done });
        setFocus({ field: "" });
      });
    });
  }

  function resolve(keepMine: boolean) {
    const mine = { ...saved.values, ...edits } as AnyContent;
    const still = keepMine ? changedFields(saved.values, mine) : [];
    setEdits(Object.fromEntries(still.map((field) => [field, edits[field]])));
    setBase(saved);
    setConflict(false);
    setProblems([]);
    setMessage({
      error: false,
      text: keepMine
        ? "Your changes are kept but not saved yet. Check them, then save."
        : "Your changes were dropped. This is the saved version.",
    });
    setFocus({ field: "" });
  }

  const names = (fields: string[]) =>
    fields.map((field) => contentFieldLabels[field] ?? field).join(", ");
  const publishable = !dirty && !conflict && saved.state !== "published";
  const live = saved.state === "published" || saved.state === "changed";

  return (
    <div ref={root}>
      <div ref={status} tabIndex={-1} className="mt-6 min-h-6">
        {conflict ? (
          <Notice tone="error" title="This was changed elsewhere, so nothing was saved">
            <p>
              Changed elsewhere: {names(changedFields(base.values, saved.values)) || "only its status"}
              . Changed by you: {names(Object.keys(edits))}.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={() => resolve(true)} className={buttonStyles.primary}>
                Keep my changes
              </button>
              <button
                type="button"
                onClick={() => resolve(false)}
                className={buttonStyles.secondary}
              >
                Use the saved version
              </button>
            </div>
            <p className="mt-2">
              Keeping yours replaces only the parts you changed. You can check them before saving.
            </p>
          </Notice>
        ) : (
          message && (
            <p
              role={message.error ? "alert" : "status"}
              className={`font-semibold ${message.error ? "text-danger" : ""}`}
            >
              {message.text}
            </p>
          )
        )}
      </div>

      <form
        noValidate
        aria-label="Content"
        onSubmit={(event) => {
          event.preventDefault();
          run(
            () => actions.saveDraft(contentKey, base.revision, values),
            "Draft saved. Visitors do not see it yet.",
          );
        }}
        className="mt-4 max-w-3xl"
      >
        <fieldset disabled={pending || conflict} className="flex min-w-0 flex-col gap-6">
          <ContentFields
            contentKey={contentKey}
            values={values}
            set={set}
            error={(place) => problems.find(({ field }) => field === place)?.message}
            photos={loaded.photos}
            gems={loaded.gems}
          />
          <button
            type="submit"
            disabled={!dirty}
            className={`${buttonStyles.primary} self-start`}
          >
            Save draft
          </button>
        </fieldset>
      </form>

      <section aria-labelledby="publication" className="mt-12 max-w-3xl border-t border-line pt-6">
        <h2 id="publication" className="text-2xl font-semibold">
          Publication
        </h2>
        <p className="mt-2">
          <span className="font-semibold">{contentStateLabels[saved.state]}</span>
          {live && loaded.publishedAt && `. Published ${loaded.publishedAt}`}
        </p>
        <p className="mt-2">
          <Link
            href={`/admin/content/${contentKey}/preview`}
            className={actionLinkStyles}
          >
            Preview the saved draft
          </Link>
        </p>
        {dirty && <p className="text-slate">Save the draft before you publish it.</p>}
        {publishable && (
          <div className="mt-2 flex flex-col items-start gap-3">
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                name="confirmed"
                checked={confirmed}
                disabled={pending}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="size-5 flex-none accent-navy"
              />
              I have checked the preview. It is true and approved for visitors.
            </label>
            <button
              type="button"
              disabled={pending || !confirmed}
              onClick={() =>
                run(
                  () => actions.publishContent(contentKey, base.revision, confirmed),
                  "Published.",
                )
              }
              className={buttonStyles.primary}
            >
              Publish
            </button>
          </div>
        )}
        {live && !conflict && (
          <button
            type="button"
            disabled={pending || dirty}
            onClick={() => {
              if (!window.confirm("Take this away from visitors now? Your draft is kept.")) return;
              run(() => actions.withdrawContent(contentKey, base.revision), "Withdrawn.");
            }}
            className={`${buttonStyles.secondary} mt-4`}
          >
            Withdraw
          </button>
        )}
      </section>

      <section aria-labelledby="history" className="mt-12 max-w-3xl border-t border-line pt-6">
        <h2 id="history" className="text-2xl font-semibold">
          History
        </h2>
        {loaded.history.length === 0 ? (
          <p className="mt-2 text-slate">Nothing has been saved yet.</p>
        ) : (
          <ol aria-labelledby="history" className="mt-3 border-t border-line">
            {loaded.history.map((entry) => (
              <li
                key={entry.revision}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line py-3"
              >
                <p className="min-w-0 wrap-anywhere">
                  Version {entry.revision}. {entry.text}
                  <span className="block text-slate">
                    {entry.at}, {entry.author}
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    href={`/admin/content/${contentKey}/preview?version=${entry.revision}`}
                    className={actionLinkStyles}
                  >
                    Preview<span className="sr-only"> version {entry.revision}</span>
                  </Link>
                  {entry.revision !== saved.revision && (
                    <button
                      type="button"
                      disabled={pending || dirty || conflict}
                      onClick={() =>
                        run(
                          () =>
                            actions.restoreContent(contentKey, base.revision, entry.revision),
                          `Version ${entry.revision} is now the draft. Publish it to show it to visitors.`,
                        )
                      }
                      className={`${buttonStyles.secondary} px-4`}
                    >
                      Restore<span className="sr-only"> version {entry.revision}</span>
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
