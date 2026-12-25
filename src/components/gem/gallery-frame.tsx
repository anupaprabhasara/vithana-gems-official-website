import Image from "next/image";
import type { PublicPhoto } from "@/lib/gem";

/**
 * A square that holds its space before the photo arrives. The whole stone is
 * always shown: photos are fitted, never cropped.
 */
export function GalleryFrame({
  photo,
  sizes,
  eager = false,
}: {
  photo: PublicPhoto | null;
  sizes: string;
  /** In view when the page opens, so worth loading at once. */
  eager?: boolean;
}) {
  return (
    <div className="relative aspect-square w-full overflow-hidden bg-mist">
      {photo ? (
        <Image
          src={photo.url}
          alt={photo.alt}
          fill
          sizes={sizes}
          loading={eager ? "eager" : "lazy"}
          className="object-contain"
        />
      ) : (
        <p className="absolute inset-0 flex items-center justify-center p-2 text-center text-slate">
          Photograph not available
        </p>
      )}
    </div>
  );
}
