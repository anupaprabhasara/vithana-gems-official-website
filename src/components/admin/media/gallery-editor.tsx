"use client";

import { useState } from "react";
import { removeReport, saveGallery } from "@/app/admin/(signed-in)/media/actions";
import type { AssetView } from "@/lib/media";
import type { GemMedia } from "@/server/admin/media";
import { buttonStyles } from "../../ui/button";
import { AssetReview, AssetThumbnail } from "./asset-review";
import { Uploader } from "./uploader";
import { useUnsavedWarning } from "../use-unsaved-warning";
import { useTask } from "./use-task";

/** Order and cover are edited here and saved together. */
export function GalleryEditor({ media }: { media: GemMedia }) {
  const { pending, error, run } = useTask();
  const [edit, setEdit] = useState<{ removed: string[]; order: string[]; cover: string | null }>();
  const [dragged, setDragged] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const saved = media.photos.map((photo) => photo.id);
  // Photographs that finished uploading during an edit join at the end.
  const order = edit
    ? [
        ...edit.order.filter((id) => saved.includes(id)),
        ...saved.filter((id) => !edit.order.includes(id) && !edit.removed.includes(id)),
      ]
    : saved;
  const wanted = edit ? edit.cover : media.cover;
  const cover = wanted && order.includes(wanted) ? wanted : null;
  const changed = cover !== media.cover || order.join() !== saved.join();
  useUnsavedWarning(changed);
  const photo = (id: string) => media.photos.find((item) => item.id === id) as AssetView;
  const place = (id: string) => `photograph ${order.indexOf(id) + 1}`;

  function update(next: { order?: string[]; cover?: string | null; removed?: string }, say: string) {
    setEdit({
      order: next.order ?? order,
      cover: next.cover === undefined ? cover : next.cover,
      removed: [...(edit?.removed ?? []), ...(next.removed ? [next.removed] : [])],
    });
    setMessage(say);
  }

  function move(id: string, to: number) {
    if (to < 0 || to >= order.length || order[to] === id) return;
    const next = order.filter((item) => item !== id);
    next.splice(to, 0, id);
    update({ order: next }, `Moved to position ${to + 1} of ${order.length}. Not saved yet.`);
  }

  return (
    <div className="flex flex-col gap-8">
      <Uploader kind="photo" gem={media.id} label="Add photographs" />
      <div>
        <p role="status" className="min-h-6">
          {message}
        </p>
        {order.length === 0 ? (
          <p className="text-slate">No photographs in this listing.</p>
        ) : (
          <ol
            aria-label="Photographs in display order"
            className="mt-3 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"
          >
            {order.map((id, index) => {
              const asset = photo(id);
              return (
                <li
                  key={id}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", id);
                    setDragged(id);
                  }}
                  onDragEnd={() => setDragged(null)}
                  onDragOver={(event) => dragged && event.preventDefault()}
                  onDrop={(event) => {
                    if (!dragged) return;
                    event.preventDefault();
                    move(dragged, index);
                  }}
                  className={`flex min-w-0 flex-col gap-3 ${dragged === id ? "opacity-50" : ""}`}
                >
                  <div className="cursor-grab">
                    <AssetThumbnail asset={asset} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4">
                    <span className="font-semibold">{index + 1}</span>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="cover"
                        checked={cover === id}
                        onChange={() => update({ cover: id }, "Cover changed. Not saved yet.")}
                        className="size-5 accent-navy"
                      />
                      Cover<span className="sr-only">: {place(id)}</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {([["Earlier", index - 1], ["Later", index + 1]] as const).map(([label, to]) => (
                      <button
                        key={label}
                        type="button"
                        // Stays focusable at the ends, so keyboard users keep their place.
                        aria-disabled={to < 0 || to >= order.length}
                        onClick={() => move(id, to)}
                        className={`${buttonStyles.secondary} px-3 aria-disabled:opacity-60`}
                      >
                        {label}
                        <span className="sr-only">: move {place(id)}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      update(
                        {
                          order: order.filter((item) => item !== id),
                          cover: cover === id ? null : cover,
                          removed: id,
                        },
                        "Removed from this listing. Not saved yet.",
                      )
                    }
                    className={buttonStyles.secondary}
                  >
                    Remove<span className="sr-only"> {place(id)}</span>
                  </button>
                  <details open={asset.state === "quarantined"}>
                    <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">
                      Details and review
                    </summary>
                    <AssetReview key={asset.revision} asset={asset} onDone={setMessage} />
                  </details>
                  <details>
                    <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">
                      Replace
                    </summary>
                    <Uploader
                      kind="photo"
                      gem={media.id}
                      replaces={id}
                      label="New photograph"
                    />
                    <p className="mt-2 text-slate">
                      The old one stays until you approve the new one below.
                    </p>
                  </details>
                </li>
              );
            })}
          </ol>
        )}
        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={pending || !changed}
            onClick={() =>
              run(
                () => saveGallery(media.id, media.revision, { gallery: order, cover }),
                () => {
                  setEdit(undefined);
                  setMessage("Order and cover saved.");
                },
              )
            }
            className={buttonStyles.primary}
          >
            Save order and cover
          </button>
          {changed && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setEdit(undefined);
                setMessage("Changes undone.");
              }}
              className={buttonStyles.secondary}
            >
              Undo changes
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-3 font-semibold text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

/** The one report a listing may show, and its upload. */
export function ReportEditor({ media }: { media: GemMedia }) {
  const { pending, error, run } = useTask();
  return (
    <div className="grid gap-8 lg:grid-cols-[20rem_1fr]">
      {media.report ? (
        <div className="flex flex-col gap-4">
          <AssetThumbnail asset={media.report} />
          <AssetReview key={media.report.revision} asset={media.report} />
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => removeReport(media.id, media.revision))}
            className={buttonStyles.secondary}
          >
            Remove report from listing
          </button>
          {error && (
            <p role="alert" className="font-semibold text-danger">
              {error}
            </p>
          )}
        </div>
      ) : (
        <p className="text-slate">No report in this listing.</p>
      )}
      <div>
        <Uploader kind="certificate" gem={media.id} label="Add a report for visitors" />
        <p className="mt-2 max-w-prose text-slate">
          Once approved, it becomes the report of this listing. Visitors see it only while the
          listing is published and has a laboratory and report number.
        </p>
      </div>
    </div>
  );
}
