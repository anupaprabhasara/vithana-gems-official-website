import "server-only";
import { connectDatabase } from "../database";
import { Gem } from "../models/gem";
import { requireAdmin } from "./access";

export type StockCounts = Record<
  "available" | "reserved" | "sold" | "draft",
  number
>;

/** Published gems by stock state, and drafts. Archived gems are left out. */
export async function getStockCounts(): Promise<StockCounts> {
  await requireAdmin();
  await connectDatabase();
  const groups = await Gem.aggregate<{ _id: keyof StockCounts; count: number }>([
    { $match: { publication: { $in: ["published", "draft"] } } },
    {
      $group: {
        _id: { $cond: [{ $eq: ["$publication", "draft"] }, "draft", "$stock"] },
        count: { $sum: 1 },
      },
    },
  ]);
  const counts: StockCounts = { available: 0, reserved: 0, sold: 0, draft: 0 };
  for (const { _id, count } of groups) counts[_id] = count;
  return counts;
}
