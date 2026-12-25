import type { GemMedia } from "@/server/admin/media";
import { Notice } from "../../ui/feedback";
import { AssetList } from "./asset-list";
import { GalleryEditor } from "./gallery-editor";

export const StorageMissing = () => (
  <Notice tone="error" title="File storage is not set up">
    The steps are in docs/vithana/MEDIA.md.
  </Notice>
);

/** The listing's photographs, then files that still wait for a decision. */
export function GemPhotographs({ media }: { media: GemMedia }) {
  return (
    <>
      <GalleryEditor media={media} />
      {media.waiting.length > 0 && (
        <div className="mt-10">
          <h3 className="text-xl font-semibold">Not in the listing yet</h3>
          <AssetList assets={media.waiting} />
        </div>
      )}
    </>
  );
}
