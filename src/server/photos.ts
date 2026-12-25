import "server-only";
import { connectDatabase } from "./database";
import { readFile } from "./media/storage";
import { Asset } from "./models/asset";

/**
 * The cleaned copy of an approved photograph, by its public name. Withdrawing
 * the photograph removes the name, so the address stops working at once.
 */
export async function readPublicPhoto(name: string): Promise<Buffer | null> {
  const [, publicKey, id] = /^(([a-f0-9]{24})-[a-z0-9]{1,16})\.jpg$/.exec(name) ?? [];
  if (!id) return null;
  await connectDatabase();
  const photo = await Asset.findOne({
    _id: id,
    kind: "photo",
    state: "approved",
    publicKey,
  }).lean();
  return photo?.cleanKey ? readFile(photo.cleanKey) : null;
}
