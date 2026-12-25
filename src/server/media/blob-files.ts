import "server-only";
import { BlobNotFoundError, del, get, head, put } from "@vercel/blob";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import type { FileStore } from "./storage";

/** One private Vercel Blob store. Each call names its key, so no other is used. */
export const blobFiles = (token: string): FileStore => ({
  // Straight from the browser, because Vercel refuses requests over 4.5 MB.
  grantUpload: async ({ key, contentType, size, expiresAt }) => ({
    pathname: key,
    token: await generateClientTokenFromReadWriteToken({
      token,
      pathname: key,
      allowedContentTypes: [contentType],
      maximumSizeInBytes: size,
      validUntil: expiresAt.getTime(),
      addRandomSuffix: false,
      allowOverwrite: false,
    }),
  }),
  async write(key, body, contentType) {
    await put(key, body, {
      access: "private",
      token,
      contentType,
      addRandomSuffix: false,
      // Two checks at once may write the same cleaned copy.
      allowOverwrite: true,
    });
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
    return file?.stream
      ? Buffer.from(await new Response(file.stream).arrayBuffer())
      : null;
  },
  remove: (key) => del(key, { token }),
});
