"use client";

import Image from "next/image";
import { useState } from "react";
import * as actions from "@/app/admin/(signed-in)/media/actions";
import { formatFileSize, mediaRules, type AssetView } from "@/lib/media";
import { buttonStyles, textLinkStyles } from "../../ui/button";
import { TextField } from "../../ui/form";
import { stateLabels } from "./labels";
import { useTask } from "./use-task";

const fileUrl = (id: string, view: string) => `/api/admin/media/${id}/file?view=${view}`;

export function AssetThumbnail({ asset }: { asset: AssetView }) {
  return (
    <div className="relative aspect-square w-full bg-mist">
      {asset.viewable ? (
        <Image
          // The optimiser has no session, so private files come directly.
          unoptimized
          fill
          src={fileUrl(asset.id, "thumb")}
          alt={asset.alt ?? asset.fileName}
          className="object-contain"
          draggable={false}
        />
      ) : (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-slate">
          {asset.contentType === "application/pdf" ? "PDF, no preview" : "No preview"}
        </p>
      )}
    </div>
  );
}

const confirmations = {
  photo: "I may use this photograph, it shows this stone, and nothing in it is private.",
  certificate:
    "I opened it at full size. It is genuine, and no name, address or other personal detail can be read.",
  document: "I know where this file came from. It is kept private.",
};

/** Details and decisions for one file. Remount it when the revision changes. */
export function AssetReview({
  asset,
  onDone,
}: {
  asset: AssetView;
  /** Told what happened, because the file may leave the list. */
  onDone?: (message: string) => void;
}) {
  const { id, kind, state, revision } = asset;
  const { pending, error, run } = useTask();
  const [alt, setAlt] = useState(asset.alt ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const photo = kind === "photo";
  const passed = state === "quarantined" || state === "approved" || state === "withdrawn";
  const decidable = state === "quarantined" || state === "withdrawn";

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="font-semibold wrap-anywhere">{asset.fileName}</p>
        <p className="text-slate">
          {mediaRules[kind].label}
          {asset.sizeBytes && `, ${formatFileSize(asset.sizeBytes)}`}
          {asset.width && `, shown at ${asset.width} × ${asset.height}`}
        </p>
        <p>
          <span className="font-semibold">{stateLabels[state]}</span>
          {asset.usedBy.length > 0 && `. Used by ${asset.usedBy.join(", ")}`}
        </p>
        {state === "approved" && kind !== "document" && (
          <p className="text-slate">
            ID for spreadsheets: <span className="font-mono select-all wrap-anywhere">{id}</span>
          </p>
        )}
        {asset.problem && <p className="text-danger">{asset.problem}</p>}
        {passed && (
          <p className="flex flex-wrap gap-x-5">
            {asset.viewable && (
              <a
                href={fileUrl(id, "full")}
                target="_blank"
                rel="noreferrer"
                className={`${textLinkStyles} inline-flex min-h-11 items-center`}
              >
                Open at full size
              </a>
            )}
            <a
              href={fileUrl(id, "original")}
              download
              className={`${textLinkStyles} inline-flex min-h-11 items-center`}
            >
              Download original
            </a>
          </p>
        )}
      </div>

      {photo && passed && (
        <TextField
          required
          label="Description"
          hint="What the photograph shows, for people who cannot see it."
          value={alt}
          maxLength={300}
          onChange={(event) => setAlt(event.target.value)}
        />
      )}
      {photo && state === "approved" && (
        <button
          type="button"
          disabled={pending || alt === (asset.alt ?? "")}
          onClick={() =>
            run(() => actions.updateAlt(id, revision, alt), () => onDone?.("Description saved."))
          }
          className={buttonStyles.secondary}
        >
          Save description
        </button>
      )}

      {decidable && (
        <>
          <p className="text-slate">
            File type and contents were checked. The file has not been scanned for viruses.
          </p>
          <label className="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
              className="mt-0.5 size-5 flex-none accent-navy"
            />
            {confirmations[kind]}
          </label>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(
                () => actions.approveAsset(id, { revision, alt: photo ? alt : null, confirmed }),
                () => onDone?.(`${asset.fileName} was approved.`),
              )
            }
            className={buttonStyles.primary}
          >
            Approve
          </button>
        </>
      )}

      {state === "quarantined" && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">Refuse</summary>
          <div className="flex flex-col gap-3">
            <TextField
              label="Reason"
              value={reason}
              maxLength={300}
              onChange={(event) => setReason(event.target.value)}
            />
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                run(
                  () => actions.rejectAsset(id, { revision, reason }),
                  () => onDone?.(`${asset.fileName} was refused.`),
                )
              }
              className={buttonStyles.secondary}
            >
              Refuse this file
            </button>
          </div>
        </details>
      )}

      {kind !== "document" && (state === "quarantined" || state === "approved") && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">
            Use in a listing
          </summary>
          <div className="flex flex-col gap-3">
            <TextField
              required
              label="Gem reference"
              hint="For example VG-001."
              value={reference}
              onChange={(event) => setReference(event.target.value)}
            />
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                run(
                  () => actions.attachAsset(id, reference),
                  () => onDone?.(`${asset.fileName} was added to ${reference}.`),
                )
              }
              className={buttonStyles.secondary}
            >
              Add to listing
            </button>
          </div>
        </details>
      )}

      {state === "approved" && (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            run(
              () => actions.withdrawAsset(id, revision),
              () => onDone?.(`${asset.fileName} was withdrawn.`),
            )
          }
          className={buttonStyles.secondary}
        >
          Withdraw
        </button>
      )}

      {state === "pending" && (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(async () => {
                const result = await actions.finishUpload(id);
                if (result.ok && result.value.state === "not-uploaded") {
                  return { ok: false, message: "The file has not arrived. Cancel and upload it again." };
                }
                if (result.ok) onDone?.(`${asset.fileName} was checked.`);
                return result;
              })
            }
            className={buttonStyles.secondary}
          >
            Check again
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(
                () => actions.cancelUpload(id),
                () => onDone?.(`${asset.fileName} was cancelled.`),
              )
            }
            className={buttonStyles.secondary}
          >
            Cancel upload
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
