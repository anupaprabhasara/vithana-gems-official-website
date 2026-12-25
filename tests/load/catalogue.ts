import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import mongoose from "mongoose";
import { catalogueHref, GEMS_PER_PAGE, gemSorts, parseCatalogueQuery } from "@/lib/catalogue";
import { searchCatalogue } from "@/server/catalogue";
import { connectDatabase, disconnectDatabase } from "@/server/database";
import { findPublicGem, findSimilarGems, listPublicCategories } from "@/server/gems";
import { Asset, type AssetRecord } from "@/server/models/asset";
import { Gem, type GemRecord } from "@/server/models/gem";
import { seedDemoCatalogue } from "../../scripts/fixtures";
import { startReplicaSet } from "../../scripts/local-database";
import { serviceEnvNames } from "../setup/service-env";

// Measures search and pages on 1,000 and 10,000 made-up stones, with the
// production build and a temporary database. Wrong pages, failed answers, whole
// scans of stored stones and too many connections fail the run. Times are only
// reported, because they depend on the computer. See docs/vithana/QA.md.

const SIZES = [1_000, 10_000];
const VISITORS = 20;
const REQUESTS = 600;
const PORT = 3105;
/** Five for work and a few with which the driver watches the server. */
const MAX_CONNECTIONS = 10;

const scenarios = {
  "First page": "/gems?currency=USD",
  "Price order, LKR": "/gems?sort=price-asc&currency=LKR",
  "Combined filters": "/gems?type=sapphire&colour=blue&minPrice=200&maxPrice=5000&currency=USD",
  "Exact ID": "/gems?q=LT-00500&currency=USD",
  "Words": "/gems?q=blue+sapphire&currency=USD",
  "Nothing found": "/gems?q=no-such-stone&currency=USD",
  // The middle of the list is added below.
} as Record<string, string>;

const problems: string[] = [];
const check = (right: boolean, problem: string) => {
  if (!right) problems.push(problem);
};

/** Copies the demo stones with values that repeat, so that many are tied. */
async function fill(size: number) {
  await seedDemoCatalogue();
  const stones = await Gem.find({ publication: "published" }).sort({ reference: 1 }).lean();
  const files = new Map((await Asset.find().lean()).map((file) => [String(file._id), file]));
  const now = Date.UTC(2026, 5, 1);
  const gems: GemRecord[] = [];
  const assets: AssetRecord[] = [];
  for (let index = 1; index <= size - stones.length; index++) {
    const model = stones[index % stones.length];
    const number = String(index).padStart(5, "0");
    const copy = (id: unknown, kind: string) => {
      const file = files.get(String(id));
      if (!file) return null;
      const _id = new mongoose.Types.ObjectId();
      const name = `load-${kind}-${number}`;
      assets.push({ ...file, _id, storageKey: name, cleanKey: name, publicKey: file.publicKey && name });
      return _id;
    };
    const cover = copy(model.cover, "photo");
    gems.push({
      ...model,
      _id: new mongoose.Types.ObjectId(),
      reference: `LT-${number}`,
      slug: `load-test-${number}`,
      name: `${model.name} ${number}`,
      cover,
      gallery: cover ? [cover] : [],
      reportAsset: copy(model.reportAsset, "report"),
      stock: index % 10 === 0 ? "sold" : index % 25 === 0 ? "reserved" : "available",
      featured: false,
      // 500 prices and 300 weights, so most stones share theirs.
      priceUsdMinor: 5_000 + ((index * 37) % 500) * 1_000,
      priceLkrMinor: 1_500_000 + ((index * 53) % 500) * 310_000,
      caratMilli: index % 20 === 0 ? null : 500 + ((index * 17) % 300) * 10,
      // Several stones a minute, as an import would leave them.
      publishedAt: new Date(now + Math.floor(index / 5) * 60_000),
    });
  }
  await Asset.collection.insertMany(assets as never[]);
  await Gem.collection.insertMany(gems as never[]);
}

const query = (address: string) =>
  parseCatalogueQuery(Object.fromEntries(new URL(address, "http://localhost").searchParams));

/** Follows "Next" to the end of every order: each stone once, in order, with its number. */
async function walk(size: number) {
  let middle = "";
  for (const sort of gemSorts.filter((name) => name !== "relevance")) {
    const seen = new Set<string>();
    const asked = query(`/gems?sort=${sort}`);
    for (let cursor = null, page = 0; ; page++) {
      const result = await searchCatalogue({ ...asked, cursor }, { currency: "USD" });
      check(result.total === size, `${sort}: total ${result.total} instead of ${size}`);
      check(result.first === page * GEMS_PER_PAGE + 1, `${sort}: page ${page + 1} starts at ${result.first}`);
      const amounts = result.gems.flatMap(({ prices, caratMilli }) =>
        sort.startsWith("price") ? [prices!.USD] : sort.startsWith("carat") && caratMilli ? [caratMilli] : []);
      const way = sort.endsWith("asc") ? 1 : -1;
      check(amounts.every((amount, at) => at === 0 || (amount - amounts[at - 1]) * way >= 0), `${sort}: page ${page + 1} is out of order`);
      for (const { reference } of result.gems) seen.add(reference);
      if (sort === "newest" && page === Math.floor(size / GEMS_PER_PAGE / 2)) {
        middle = catalogueHref({ ...asked, cursor: result.next }, "USD");
      }
      if (!result.next) break;
      cursor = result.next;
    }
    check(seen.size === size, `${sort}: ${seen.size} different stones instead of ${size}`);
  }
  const exact = await searchCatalogue(query("/gems?q=LT-00500"), { currency: "USD" });
  check(exact.total === 1 && exact.gems[0]?.reference === "LT-00500", "The exact ID did not find its stone");
  return middle;
}

type Scan = { queries: number; keys: number; documents: number; slowest: number; collectionScans: string[] };

/** What MongoDB itself says it read for one page. */
async function scans(work: () => Promise<unknown>): Promise<Scan> {
  const db = mongoose.connection.db!;
  await db.command({ profile: 0 });
  await db.collection("system.profile").drop().catch(() => {});
  await db.command({ profile: 2 });
  await work();
  await db.command({ profile: 0 });
  const entries = await db.collection("system.profile")
    .find({ ns: { $in: ["gems", "assets"].map((name) => `${db.databaseName}.${name}`) } }).toArray();
  const sum = (field: string) => entries.reduce((total, entry) => total + (entry[field] ?? 0), 0);
  return {
    queries: entries.length,
    keys: sum("keysExamined"),
    documents: sum("docsExamined"),
    slowest: Math.max(0, ...entries.map(({ millis }) => millis)),
    collectionScans: entries.filter(({ planSummary }) => /COLLSCAN/.test(planSummary ?? "")).map(({ ns }) => ns),
  };
}

const at = (times: number[], share: number) =>
  Math.round(times.toSorted((a, b) => a - b)[Math.min(times.length - 1, Math.floor(times.length * share))]);

async function startSite() {
  const blank = Object.fromEntries(serviceEnvNames().map((name) => [name, ""]));
  const site = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(PORT)],
    { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, ...blank, MONGODB_URI: process.env.MONGODB_URI } },
  );
  const ended = new Promise<never>((_, reject) =>
    site.once("exit", () => reject(new Error("The site did not start. Run `pnpm build` first."))));
  ended.catch(() => {});
  const answers = async () => {
    for (;;) {
      if (await fetch(`http://127.0.0.1:${PORT}/robots.txt`).then(({ ok }) => ok, () => false)) return;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  };
  await Promise.race([answers(), ended]);
  return async () => {
    const closed = new Promise((resolve) => site.once("exit", resolve));
    site.kill();
    await closed;
  };
}

const connections = async () =>
  (await mongoose.connection.db!.admin().command({ serverStatus: 1 })).connections.current as number;

/** Each visitor asks for the next page as soon as the last one has arrived. */
async function load(addresses: [string, string][], visitors: number, requests: number) {
  const times = new Map<string, number[]>(addresses.map(([name]) => [name, []]));
  let next = 0;
  const visitor = async () => {
    while (next < requests) {
      const [name, address] = addresses[next++ % addresses.length];
      const start = performance.now();
      const response = await fetch(`http://127.0.0.1:${PORT}${address}`);
      const body = await response.text();
      times.get(name)!.push(performance.now() - start);
      check(response.ok && !body.includes("could not load"), `${name}: status ${response.status} or an error on the page`);
    }
  };
  const start = performance.now();
  await Promise.all(Array.from({ length: visitors }, visitor));
  return { times, perSecond: Math.round((requests / (performance.now() - start)) * 1000) };
}

async function measure(size: number) {
  const database = await startReplicaSet(false);
  try {
    const address = new URL(database.getUri());
    address.pathname = "/vithana_test_load";
    process.env.MONGODB_URI = address.href;
    await fill(size);
    await connectDatabase();
    const middle = await walk(size);

    const pages = { ...scenarios, "Middle of the list": middle };
    const read = async (href: string) => {
      await listPublicCategories();
      await searchCatalogue(query(href), { currency: href.includes("LKR") ? "LKR" : "USD" });
    };
    const stone = async () => {
      const found = await findPublicGem("load-test-00500");
      if (found?.kind === "gem") await findSimilarGems(found.gem, "USD");
    };
    const scanned: Record<string, Scan> = {};
    for (const [name, href] of Object.entries(pages)) scanned[name] = await scans(() => read(href));
    scanned["A stone"] = await scans(stone);
    for (const [name, { collectionScans }] of Object.entries(scanned)) {
      check(collectionScans.length === 0, `${name}: whole scan of ${collectionScans}`);
    }

    const before = await connections();
    const stop = await startSite();
    try {
      const addresses = [...Object.entries(pages), ["A stone", "/gems/load-test-00500"]] as [string, string][];
      // The first answers also load the code, which is not what is measured.
      await load(addresses, 1, addresses.length * 2);
      const alone = await load(addresses, 1, addresses.length * 10);
      let peak = 0;
      const watch = setInterval(async () => {
        peak = Math.max(peak, await connections().catch(() => 0));
      }, 100);
      const busy = await load(addresses, VISITORS, REQUESTS);
      clearInterval(watch);
      const used = peak - before;
      check(used <= MAX_CONNECTIONS, `${used} database connections`);
      console.log(`\n${size} stones. Load: ${VISITORS} visitors at once, ${REQUESTS} requests, ${busy.perSecond} answers a second, up to ${used} database connections.`);
      const rows = addresses.map(([name]) => {
        const { queries, keys, documents, slowest } = scanned[name];
        const one = alone.times.get(name)!;
        const many = busy.times.get(name)!;
        return {
          page: name, "alone p50 ms": at(one, 0.5), "load p50 ms": at(many, 0.5), "load p95 ms": at(many, 0.95),
          queries, keys, documents, "slowest query ms": slowest,
        };
      });
      console.table(rows);
      return { size, connections: used, perSecond: busy.perSecond, rows };
    } finally {
      await stop();
    }
  } finally {
    await disconnectDatabase();
    await database.stop();
  }
}

const results = [];
for (const size of SIZES) results.push(await measure(size));
await mkdir("test-results", { recursive: true });
await writeFile(
  "test-results/load.json",
  JSON.stringify({ visitors: VISITORS, requests: REQUESTS, processors: availableParallelism(), results }, null, 2),
);
if (problems.length) {
  console.error(`\nFailed:\n${[...new Set(problems)].map((problem) => `- ${problem}`).join("\n")}`);
  process.exitCode = 1;
}
