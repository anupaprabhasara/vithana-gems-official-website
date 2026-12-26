import { vi } from "vitest";

// The real Blob library with only the network replaced. The key is made up and
// assembled here so that no scanner mistakes it.
export const TOKEN = ["vercel", "blob", "rw", "teststore", "secret"].join("_");

type Call = { url: URL; method: string; headers: Headers };

export const blobStore = {
  calls: [] as Call[],
  files: new Map<string, Buffer>(),
  /** Begins with an empty store. Undo it with `unstubAllEnvs` and `unstubAllGlobals`. */
  open(address = "mongodb+srv://cluster.example.test/vithana") {
    const { calls, files } = blobStore;
    calls.length = 0;
    files.clear();
    // The open connection stays; only the choice of file store sees this address.
    vi.stubEnv("MONGODB_URI", address);
    vi.stubEnv("BLOB_PRIVATE_READ_WRITE_TOKEN", TOKEN);
    vi.stubGlobal("fetch", async (input: string | URL, init: RequestInit = {}) => {
      const url = new URL(input);
      const method = init.method ?? "GET";
      calls.push({ url, method, headers: new Headers(init.headers) });
      if (url.hostname.endsWith(".blob.vercel-storage.com")) {
        const file = files.get(url.pathname.slice(1));
        return new Response(file && new Uint8Array(file), { status: file ? 200 : 404 });
      }
      if (method === "PUT") {
        const pathname = url.searchParams.get("pathname")!;
        files.set(pathname, Buffer.from(await new Response(init.body).arrayBuffer()));
        return Response.json({ url: `https://teststore.private.blob.vercel-storage.com/${pathname}`, pathname });
      }
      if (method === "POST") {
        for (const key of JSON.parse(String(init.body)).urls) files.delete(key);
        return Response.json({});
      }
      const pathname = url.searchParams.get("url") ?? "";
      const file = files.get(pathname);
      return file
        ? Response.json({ pathname, size: file.length, uploadedAt: new Date() })
        : Response.json({ error: { code: "not_found" } }, { status: 404 });
    });
  },
};
