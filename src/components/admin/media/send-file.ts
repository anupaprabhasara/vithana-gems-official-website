import type { UploadGrant } from "@/lib/media";

/** Sends one file straight to storage. Rejects when cut off or cancelled. */
export async function sendFile(
  grant: UploadGrant,
  file: File,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<void> {
  if (grant.via === "local") return sendLocally(grant.url, file, onProgress, signal);
  const { put } = await import("@vercel/blob/client");
  await put(grant.pathname, file, {
    access: "private",
    token: grant.token,
    contentType: file.type,
    // Large files travel in parts, and a failed part is sent again.
    multipart: file.size > 8 * 1024 * 1024,
    abortSignal: signal,
    onUploadProgress: ({ percentage }) => onProgress(percentage),
  });
}

/** `fetch` cannot report upload progress. */
function sendLocally(
  url: string,
  file: File,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const request = new XMLHttpRequest();
    signal.addEventListener("abort", () => request.abort(), { once: true });
    request.upload.onprogress = ({ loaded, total }) => onProgress((loaded / total) * 100);
    request.onload = () =>
      request.status === 204 ? resolve() : reject(new Error(request.responseText));
    request.onerror = () => reject(new Error("Network error"));
    request.onabort = () => reject(new Error("Cancelled"));
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", file.type);
    request.send(file);
  });
}
