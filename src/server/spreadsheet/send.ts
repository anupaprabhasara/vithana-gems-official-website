import "server-only";
import { transferFormats, type TransferFormat } from "@/lib/transfer";
import type { TransferFile } from "./file";

/** Excel unless the address asks for CSV. */
export const formatIn = (request: Request): TransferFormat =>
  transferFormats.find((format) => format === new URL(request.url).searchParams.get("format")) ??
  "xlsx";

/** Always a download: the browser must not open an uploaded file in place. */
export function sendFile(file: TransferFile | null): Response {
  if (!file) return new Response("File not found", { status: 404 });
  return new Response(new Blob([new Uint8Array(file.body)]).stream(), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `attachment; filename="${file.name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
