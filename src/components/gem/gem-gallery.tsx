"use client";

import { useState } from "react";
import type { PublicPhoto } from "@/lib/gem";
import { GalleryFrame } from "./gallery-frame";

/** One large photograph, starting with the cover, and a button for each. */
export function GemGallery({
  cover,
  photos,
}: {
  cover: PublicPhoto | null;
  photos: PublicPhoto[];
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const shown = photos.find(({ url }) => url === chosen) ?? cover ?? photos[0] ?? null;
  return (
    <div>
      <GalleryFrame photo={shown} sizes="(min-width: 64rem) 36rem, 100vw" eager />
      {photos.length > 1 && (
        <ul aria-label="All photographs" className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-5">
          {photos.map((photo, index) => (
            <li key={photo.url}>
              <button
                type="button"
                aria-label={`Show photograph ${index + 1} of ${photos.length}`}
                aria-pressed={photo.url === shown?.url}
                onClick={() => setChosen(photo.url)}
                className="block w-full cursor-pointer border-b-2 border-transparent pb-1 hover:border-line aria-pressed:border-gold"
              >
                <GalleryFrame photo={photo} sizes="10rem" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
