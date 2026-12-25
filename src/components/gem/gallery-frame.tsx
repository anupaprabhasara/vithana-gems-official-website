"use client";

import Image from "next/image";
import { useState } from "react";
import type { PublicPhoto } from "@/lib/gem";

/**
 * A square that holds its space before the photo arrives. The whole stone is
 * always shown: photos are fitted, never cropped.
 */
export function GalleryFrame({
  photo,
  sizes,
  eager = false,
  preview,
}: {
  photo: PublicPhoto | null;
  sizes: string;
  /** In view when the page opens, so worth loading at once. */
  eager?: boolean;
  /** `sizes` of a small copy already on the page, shown until the large one is here. */
  preview?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const broken = photo !== null && failed === photo.url;
  return (
    <div className="relative aspect-square w-full overflow-hidden bg-mist">
      {photo && !broken ? (
        // A new element for each photo, so the last one never stands in for the next.
        <div key={photo.url} className="absolute inset-0">
          {preview && (
            <Image src={photo.url} alt="" fill sizes={preview} loading="eager" className="object-contain" />
          )}
          <Image
            src={photo.url}
            alt={photo.alt}
            fill
            sizes={sizes}
            loading={eager ? "eager" : "lazy"}
            fetchPriority={eager ? "high" : undefined}
            onError={() => setFailed(photo.url)}
            className="object-contain"
          />
        </div>
      ) : (
        <p className="absolute inset-0 flex items-center justify-center p-2 text-center text-slate">
          {broken ? "Photograph could not be loaded" : "Photograph not available"}
        </p>
      )}
    </div>
  );
}
