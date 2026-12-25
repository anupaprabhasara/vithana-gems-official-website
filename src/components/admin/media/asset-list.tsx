"use client";

import { useRef, useState, type ReactNode } from "react";
import { deleteUnused } from "@/app/admin/(signed-in)/media/actions";
import { formatFileSize, type AssetView } from "@/lib/media";
import { buttonStyles } from "../../ui/button";
import { AssetReview, AssetThumbnail } from "./asset-review";
import { stateLabels } from "./labels";
import { useTask } from "./use-task";

/** Says what happened and takes the focus, as the card may be gone. */
function useAnnouncement() {
  const ref = useRef<HTMLParagraphElement>(null);
  const [message, setMessage] = useState("");
  const announce = (text: string) => {
    setMessage(text);
    ref.current?.focus();
  };
  const region: ReactNode = (
    <p ref={ref} role="status" tabIndex={-1} className="min-h-6 font-semibold">
      {message}
    </p>
  );
  return { announce, region };
}

export function AssetList({ assets }: { assets: AssetView[] }) {
  const { announce, region } = useAnnouncement();
  return (
    <>
      {region}
      <ul
        aria-label="Files"
        className="mt-3 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"
      >
        {assets.map((asset) => (
          <li key={asset.id} className="flex min-w-0 flex-col gap-4">
            <AssetThumbnail asset={asset} />
            <AssetReview key={asset.revision} asset={asset} onDone={announce} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** Deletes only what the administrator ticks. */
export function CleanupList({ assets }: { assets: AssetView[] }) {
  const { announce, region } = useAnnouncement();
  const [chosen, setChosen] = useState<string[]>([]);
  const { pending, error, run } = useTask();
  const selected = chosen.filter((id) => assets.some((asset) => asset.id === id));
  return (
    <>
      {region}
      <ul aria-label="Unused files" className="mt-3 border-t border-line">
        {assets.map((asset) => (
          <li key={asset.id} className="border-b border-line">
            <label className="flex min-h-11 cursor-pointer items-center gap-3 py-3">
              <input
                type="checkbox"
                checked={selected.includes(asset.id)}
                onChange={(event) =>
                  setChosen(
                    event.target.checked
                      ? [...selected, asset.id]
                      : selected.filter((id) => id !== asset.id),
                  )
                }
                className="size-5 flex-none accent-navy"
              />
              <span className="min-w-0 wrap-anywhere">
                {asset.fileName}{" "}
                <span className="text-slate">
                  ({stateLabels[asset.state]}
                  {asset.sizeBytes && `, ${formatFileSize(asset.sizeBytes)}`}, added{" "}
                  {asset.createdAt.slice(0, 10)})
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={pending || selected.length === 0}
        onClick={() => {
          if (!window.confirm(`Delete ${selected.length} files? This cannot be undone.`)) return;
          run(
            () => deleteUnused(selected),
            () => announce("The selected files were deleted."),
          );
        }}
        className={`${buttonStyles.primary} mt-6`}
      >
        Delete selected files
      </button>
      {error && (
        <p role="alert" className="mt-3 font-semibold text-danger">
          {error}
        </p>
      )}
    </>
  );
}
