import "server-only";
import { BlobNotFoundError, del, get, head, put } from "@vercel/blob";
import {
  generateClientTokenFromReadWriteToken,
  handleUpload,
  type HandleUploadBody,
} from "@vercel/blob/client";
import type { MediaStorage } from "./storage";

export const COMPLETION_PATH = "/api/media/completed";

/** Each call names its own token, so neither store is ever used by default. */
export function blobStorage(tokens: {
  private: string;
  public: string;
}): MediaStorage {
  const token = tokens.private;
  return {
    async grantUpload({ id, key, contentType, size, expiresAt }) {
      const callbackUrl = completionUrl();
      return {
        via: "blob",
        pathname: key,
        token: await generateClientTokenFromReadWriteToken({
          token,
          pathname: key,
          allowedContentTypes: [contentType],
          maximumSizeInBytes: size,
          validUntil: expiresAt.getTime(),
          addRandomSuffix: false,
          allowOverwrite: false,
          ...(callbackUrl && {
            onUploadCompleted: { callbackUrl, tokenPayload: id },
          }),
        }),
      };
    },
    async size(key) {
      try {
        return (await head(key, { token })).size;
      } catch (error) {
        if (error instanceof BlobNotFoundError) return null;
        throw error;
      }
    },
    async read(key) {
      const file = await get(key, { access: "private", token, useCache: false });
      if (!file?.stream) return null;
      return Buffer.from(await new Response(file.stream).arrayBuffer());
    },
    async write(key, body, contentType) {
      await put(key, body, {
        access: "private",
        token,
        contentType,
        addRandomSuffix: false,
        // Two completion messages may write the same cleaned copy.
        allowOverwrite: true,
      });
    },
    remove: (key) => del(key, { token }),
    async publish(key, body, contentType) {
      const { url } = await put(key, body, {
        access: "public",
        token: tokens.public,
        contentType,
        addRandomSuffix: false,
        allowOverwrite: false,
      });
      return url;
    },
    unpublish: (key) => del(key, { token: tokens.public }),
  };
}

/**
 * Where Vercel Blob reports a finished upload. It cannot reach a computer at
 * home; there, the administrator's browser asks for the check instead.
 */
function completionUrl(): string | undefined {
  const { VERCEL_ENV, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_URL } = process.env;
  const host = VERCEL_ENV === "production" ? VERCEL_PROJECT_PRODUCTION_URL : VERCEL_URL;
  const origin = process.env.VERCEL_BLOB_CALLBACK_URL ?? (host && `https://${host}`);
  return origin && `${origin}${COMPLETION_PATH}`;
}

/**
 * Checks that a completion message was signed with the private store's key.
 * Returns the upload it names, or null for anything else.
 */
export async function readCompletion(
  request: Request,
  text: string,
  token: string,
): Promise<{ id: string; pathname: string } | null> {
  let completion: { id: string; pathname: string } | null = null;
  try {
    const body = JSON.parse(text) as HandleUploadBody;
    // This address reports finished uploads. It never hands out permission.
    if (body.type !== "blob.upload-completed") return null;
    await handleUpload({
      token,
      request,
      body,
      onBeforeGenerateToken: () => Promise.reject(new Error("Not offered here")),
      async onUploadCompleted({ blob, tokenPayload }) {
        completion = { id: tokenPayload ?? "", pathname: blob.pathname };
      },
    });
  } catch {
    return null;
  }
  return completion;
}
