"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import * as actions from "@/app/admin/(signed-in)/imports/actions";
import { canConfirm, stones, type TransferView } from "@/lib/transfer";
import { buttonStyles } from "../../ui/button";
import { LOST_CONNECTION, useTask } from "../media/use-task";

/** Confirming, progress, and going on after an interruption. */
export function TransferControls({ transfer }: { transfer: TransferView }) {
  const { id, digest, kind, state, counts, adds, edits, archives, live } = transfer;
  const router = useRouter();
  const { pending, error, run } = useTask();
  const status = useRef<HTMLParagraphElement>(null);
  const [confirmed, setConfirmed] = useState(false);
  // Follows each batch at once. The page itself is redrawn when all is done.
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  /** Each call applies a few lines. Closing the page only pauses the work. */
  async function applyAll() {
    const total = counts.ready;
    setProgress({ done: 0, total });
    for (;;) {
      const result = await actions.continueTransfer(id).catch(() => null);
      if (!result) return { ok: false as const, message: LOST_CONNECTION };
      if (!result.ok) return result;
      setProgress({ done: total - result.value.left, total });
      if (!result.value.left) return { ok: true as const };
    }
  }
  const start = () =>
    run(
      async () => {
        if (state === "review") {
          const result = await actions.confirmTransfer(id, digest);
          if (!result.ok) return result;
        }
        status.current?.focus();
        return applyAll();
      },
      () => router.refresh(),
    );

  if (state === "done") return null;
  const plan = [
    adds && `add ${stones(adds)} as private ${adds === 1 ? "draft" : "drafts"}`,
    edits && `${kind === "restore" ? "put back" : "change"} ${stones(edits)}`,
    archives && `archive ${stones(archives)} that the import added`,
  ].filter(Boolean);
  const working = pending && progress.total > 0;

  return (
    <div className="flex max-w-prose flex-col items-start gap-4">
      {state === "review" ? (
        canConfirm(transfer) && (
          <>
            <p className="font-semibold">This will {plan.join(" and ")}.</p>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="mt-1 size-5 flex-none accent-navy"
              />
              <span>
                I have checked the changes below.
                {live > 0 &&
                  ` ${live === 1 ? "One of these stones is" : `${live} of these stones are`} published, so visitors see the change at once.`}
              </span>
            </label>
            <button
              type="button"
              disabled={!confirmed || pending}
              onClick={start}
              className={buttonStyles.primary}
            >
              {kind === "restore" ? "Undo the import" : "Apply the changes"}
            </button>
          </>
        )
      ) : (
        !pending && (
          <>
            <p className="font-semibold">
              This was interrupted. Nothing is lost: {stones(counts.ready)} still to do.
            </p>
            <button type="button" onClick={start} className={buttonStyles.primary}>
              Continue
            </button>
          </>
        )
      )}
      <p ref={status} role="status" tabIndex={-1}>
        {working && `${progress.done} of ${progress.total} done. Keep this page open.`}
      </p>
      {working && (
        <progress value={progress.done} max={progress.total} aria-label="Progress" className="h-3 w-full accent-navy" />
      )}
      {error && (
        <p role="alert" className="font-semibold text-danger">
          {error}
        </p>
      )}
      {state === "review" && (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            run(
              () => actions.discardTransfer(id),
              () => router.push("/admin/imports"),
            )
          }
          className={buttonStyles.secondary}
        >
          Discard this review
        </button>
      )}
    </div>
  );
}

/** Prepares a review of the way back. */
export function UndoButton({ id }: { id: string }) {
  const router = useRouter();
  const { pending, error, run } = useTask();
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          run(async () => {
            const result = await actions.createRestore(id);
            if (result.ok) router.push(`/admin/imports/${result.value}`);
            return result;
          })
        }
        className={buttonStyles.secondary}
      >
        Review undoing this import
      </button>
      {error && (
        <p role="alert" className="font-semibold text-danger">
          {error}
        </p>
      )}
    </>
  );
}
