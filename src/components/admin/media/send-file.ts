import { UPLOAD_PART, type UploadGrant } from "@/lib/media";

/** Sends one file to Vercel Blob or, without a grant, to this site in parts. */
export async function sendFile(
  id: string,
  grant: UploadGrant | null,
  file: File,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<void> {
  if (grant) {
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
    return;
  }
  for (let part = 0; part * UPLOAD_PART < file.size; part++) {
    const start = part * UPLOAD_PART;
    await sendPart(
      `/api/admin/media/${id}/upload?part=${part}`,
      file.slice(start, start + UPLOAD_PART),
      (sent) => onProgress(((start + sent) / file.size) * 100),
      signal,
    );
  }
}

/** `fetch` cannot report upload progress. */
function sendPart(
  url: string,
  body: Blob,
  onProgress: (sent: number) => void,
  signal: AbortSignal,
) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const request = new XMLHttpRequest();
    const abort = () => request.abort();
    signal.addEventListener("abort", abort, { once: true });
    request.onloadend = () => signal.removeEventListener("abort", abort);
    request.upload.onprogress = ({ loaded }) => onProgress(loaded);
    request.onload = () =>
      request.status === 204 ? resolve() : reject(new Error(request.responseText));
    request.onerror = () => reject(new Error("Network error"));
    request.onabort = () => reject(new Error("Cancelled"));
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.send(body);
  });
}
