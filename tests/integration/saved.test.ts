import { beforeEach, expect, test, vi } from "vitest";
import { GET } from "@/app/api/gems/route";
import type { PublicGem } from "@/lib/gem";
import { Gem } from "@/server/models/gem";
import { resetDatabase, seedDemoCatalogue } from "../../scripts/fixtures";
import { hideSoldPrices } from "../setup/catalogue";
import { setUpTestDatabase } from "../setup/database";

setUpTestDatabase();
beforeEach(async () => {
  await resetDatabase();
  await seedDemoCatalogue();
});

const ask = (references: string) =>
  GET(new Request(`http://localhost/api/gems?${new URLSearchParams({ references })}`));

test("only listed stones are returned, in their public form", async () => {
  // VG-006 is a draft, VG-007 is archived and VG-999 does not exist.
  const response = await ask("VG-002,VG-006,VG-007,VG-999,VG-005,VG-002");
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  const text = await response.text();
  expect(text).not.toMatch(/Hidden Draft|Archived|Unproven|quotationCount|Evidence/);
  const { gems } = JSON.parse(text) as { gems: PublicGem[] };
  expect(gems.map(({ reference }) => reference).sort()).toEqual(["VG-002", "VG-005"]);
  // Claims without evidence stay hidden here as well.
  expect(gems.find(({ reference }) => reference === "VG-002")).toMatchObject({
    origin: null, treatment: null, classification: null,
  });
});

test("a hidden sold price is not given away", async () => {
  await hideSoldPrices();
  const { gems } = (await (await ask("VG-005")).json()) as { gems: PublicGem[] };
  expect(gems).toMatchObject([{ stock: "sold", prices: null, quotable: false }]);
});

test("one bounded query answers, and anything else is refused", async () => {
  const find = vi.spyOn(Gem, "find");
  const list = (length: number) =>
    Array.from({ length }, (_, index) => `VG-${String(index + 1).padStart(3, "0")}`).join(",");
  expect(((await (await ask(list(60))).json()) as { gems: unknown[] }).gems).toHaveLength(30);
  expect(find).toHaveBeenCalledTimes(1);
  for (const wrong of ["", list(61), "vg-001", "VG-001,", '{"$ne":null}']) {
    expect((await ask(wrong)).status, wrong).toBe(400);
  }
  expect(find).toHaveBeenCalledTimes(1);
  find.mockRestore();
});
