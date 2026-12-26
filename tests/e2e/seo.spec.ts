import http from "node:http";
import type { APIRequestContext } from "@playwright/test";
import { startingContent, type ContentKey } from "@/lib/content";
import { ownerPages, siteOrigin, sitePages } from "@/lib/site";
import { ADMIN_URL, servers } from "../setup/admin";
import { expect, test } from "./test";

// What search engines and link previews receive: raw answers, without a browser.
// It uses the production build, changes the shop and puts everything back.

test.describe.configure({ mode: "serial" });

const control = async (path: string, body: object) => {
  const answer = await fetch(servers.built.control + path, {
    method: "POST",
    body: JSON.stringify(body),
  });
  expect(answer.status, path).toBe(200);
};
const paragraph = { type: "paragraph", text: "Test text." };
const publish = (key: ContentKey, change: object = {}) => {
  const values = { ...startingContent[key], ...change };
  return control("/set-content", { key, draft: values, published: values });
};

/** Link previews read only the head of the first answer. */
const PREVIEW = "facebookexternalhit/1.1";

const unescape = (text: string) =>
  text
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

async function read(request: APIRequestContext, address: string, agent = PREVIEW) {
  const answer = await request.get(address, { headers: { "user-agent": agent }, maxRedirects: 0 });
  const html = await answer.text();
  const head = html.slice(0, html.indexOf("</head>"));
  const all = (pattern: RegExp) => [...head.matchAll(pattern)].map((match) => unescape(match[1]));
  const meta = (name: string) =>
    all(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`, "g"));
  const data = [
    ...html.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g),
  ].map((match) => JSON.parse(match[1]) as Record<string, unknown>);
  return {
    status: answer.status(),
    headers: answer.headers(),
    html,
    title: all(/<title>([^<]*)<\/title>/g),
    canonical: all(/<link rel="canonical" href="([^"]*)"/g),
    robots: meta("robots"),
    meta,
    data: (type: string) => data.filter((item) => item["@type"] === type),
  };
}

/** Every address in the sitemap, as a path of the test server. */
async function sitemap(request: APIRequestContext) {
  const answer = await request.get("/sitemap.xml");
  expect(answer.status()).toBe(200);
  expect(answer.headers()["content-type"]).toContain("xml");
  const found = [...(await answer.text()).matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, url]) =>
    unescape(url),
  );
  expect(new Set(found).size).toBe(found.length);
  return found.map((url) => {
    expect(url.startsWith(siteOrigin), url).toBe(true);
    return url.slice(siteOrigin.length) || "/";
  });
}

test.beforeAll(async () => {
  // Earlier tests leave their own choices behind.
  await control("/set-settings", {});
  for (const key of ownerPages) {
    await publish(key, startingContent[key].blocks.length ? {} : { blocks: [paragraph] });
  }
});
test.afterAll(async () => {
  for (const key of ownerPages) {
    await control("/set-content", { key, draft: startingContent[key], published: null });
  }
  await control("/set-settings", {});
});

test("the sitemap lists every open page once, and each names itself", async ({ request }) => {
  test.slow();
  const addresses = await sitemap(request);
  for (const key of ["home", "gems", "contact", ...ownerPages] as const) {
    expect(addresses).toContain(sitePages[key].href);
  }
  expect(addresses).toContain("/gems?category=demo-sapphires");
  for (const slug of ["demo-blue-sapphire", "demo-reserved", "demo-sold"]) {
    expect(addresses).toContain(`/gems/${slug}`);
  }
  expect(addresses.join()).not.toMatch(/hidden-draft|archived|wishlist|compare|admin|api|currency/);
  const titles = new Set<string>();
  for (const address of addresses) {
    const page = await read(request, address);
    expect(page.status, address).toBe(200);
    expect(page.canonical, address).toEqual([siteOrigin + (address === "/" ? "" : address)]);
    expect(page.meta("og:url"), address).toEqual(page.canonical);
    expect(page.robots, address).toEqual([]);
    for (const name of ["description", "og:title", "og:description", "og:image", "og:image:alt"]) {
      expect(page.meta(name), `${address} ${name}`).toHaveLength(1);
      expect(page.meta(name)[0], `${address} ${name}`).not.toBe("");
    }
    expect(page.meta("og:site_name"), address).toEqual(["Vithana Gems"]);
    expect(page.meta("twitter:card"), address).toEqual(["summary_large_image"]);
    expect(page.title, address).toHaveLength(1);
    titles.add(page.title[0]);
    const image = page.meta("og:image")[0];
    expect(image.startsWith(`${siteOrigin}/`), image).toBe(true);
    const picture = await request.get(image.slice(siteOrigin.length));
    expect(picture.status(), image).toBe(200);
    expect(picture.headers()["content-type"], image).toMatch(/^image\//);
  }
  expect(titles.size).toBe(addresses.length);
});

test("one stone has one address, whatever the currency", async ({ request }) => {
  const own = [`${siteOrigin}/gems/demo-blue-sapphire`];
  for (const query of ["", "?currency=LKR", "?currency=USD", "?request=quotation", "?utm_source=x"]) {
    expect((await read(request, `/gems/demo-blue-sapphire${query}`)).canonical, query).toEqual(own);
  }
  for (const query of ["", "?currency=LKR", "?utm_source=x", "?sort=newest"]) {
    const page = await read(request, `/gems${query}`);
    expect(page.canonical, query).toEqual([`${siteOrigin}/gems`]);
    expect(page.robots, query).toEqual([]);
  }
  const category = await read(request, "/gems?currency=LKR&category=demo-sapphires");
  expect(category.canonical).toEqual([`${siteOrigin}/gems?category=demo-sapphires`]);
  expect(category.title).toEqual(["Demo Sapphires | Vithana Gems"]);
  // Its heading and its trail say the same, once each.
  expect([...category.html.matchAll(/<h1[^>]*>([^<]*)</g)].map(([, text]) => text)).toEqual([
    "Demo Sapphires",
  ]);
  const [trail, ...others] = category.data("BreadcrumbList");
  expect(others).toEqual([]);
  expect(trail.itemListElement).toMatchObject([
    { name: "Home", item: siteOrigin },
    { name: "Gemstones", item: `${siteOrigin}/gems` },
    { name: "Demo Sapphires" },
  ]);
});

test("personal, filtered and private pages stay out of search", async ({ request }) => {
  const first = await read(request, "/gems");
  const next = unescape(/href="(\/gems\?after=[^"]*)"/.exec(first.html)![1]);
  for (const address of [
    "/wishlist",
    "/compare",
    next,
    "/gems?type=sapphire",
    "/gems?category=demo-sapphires&colour=blue",
    "/gems?sort=price-asc",
    "/gems?q=blue",
    "/gems?minPrice=100&currency=USD",
    "/gems?category=no-such-category",
  ]) {
    const page = await read(request, address);
    expect(page.status, address).toBe(200);
    expect(page.robots, address).toEqual(["noindex, follow"]);
    expect(page.canonical, address).toEqual([]);
  }
  for (const address of ["/admin", "/admin/sign-in", "/admin/gems", "/api/gems?references=VG-001"]) {
    const answer = await request.get(address, { maxRedirects: 0 });
    expect(answer.headers()["x-robots-tag"], address).toBe("noindex, nofollow");
  }
  for (const address of ["/gems/demo-hidden-draft", "/gems/demo-archived", "/gems/none", "/none"]) {
    const page = await read(request, address);
    expect(page.status, address).toBe(404);
    expect(page.robots.join(), address).toContain("noindex");
    expect(page.canonical, address).toEqual([]);
    expect(page.html, address).not.toMatch(/Demo Hidden Draft|Demo Archived/);
  }
});

test("only the public address may be listed", async () => {
  const ask = (host: string, path: string) =>
    new Promise<string | undefined>((resolve, reject) => {
      const { hostname, port } = new URL(ADMIN_URL);
      http
        .get({ hostname, port, path, headers: { host } }, (answer) => {
          answer.resume();
          resolve(answer.headers["x-robots-tag"] as string | undefined);
        })
        .on("error", reject);
    });
  for (const path of ["/", "/gems/demo-blue-sapphire", "/robots.txt", "/wishlist"]) {
    expect(await ask("vithanagems.com", path), path).toBeUndefined();
    expect(await ask("www.vithanagems.com", path), path).toBeUndefined();
    for (const host of ["preview.example.com", "vithanagems.com.example.com", "notvithanagems.com"]) {
      expect(await ask(host, path), `${host}${path}`).toBe("noindex, nofollow");
    }
  }
  expect(await ask("vithanagems.com", "/api/gems?references=VG-001")).toBe("noindex, nofollow");
  expect(await ask("vithanagems.com", "/admin/sign-in")).toBe("noindex, nofollow");
});

test("the robots file names the sitemap and hides nothing", async ({ request }) => {
  const text = await (await request.get("/robots.txt")).text();
  expect(text).toContain("User-Agent: *\nAllow: /\n");
  expect(text).toContain(`Sitemap: ${siteOrigin}/sitemap.xml`);
  expect(text).not.toContain("Disallow");
});

test("structured data says what the page says, and offers nothing", async ({ request }) => {
  for (const [slug, status] of [
    // The sales demo has sold VG-001 by now.
    ["demo-tied-price", "Available."],
    ["demo-reserved", "Reserved."],
    ["demo-sold", "Sold."],
  ]) {
    const page = await read(request, `/gems/${slug}`);
    const [product, ...none] = page.data("Product");
    expect(none).toEqual([]);
    expect(product).toMatchObject({ url: `${siteOrigin}/gems/${slug}` });
    expect(JSON.stringify(product)).not.toMatch(/"[^"]*(offer|price|review|rating|shipping|return)[^"]*":/i);
    expect(page.meta("description")[0].startsWith(status), slug).toBe(true);
    expect(page.meta("og:description")).toEqual(page.meta("description"));
    for (const image of product.image as string[]) {
      expect((await request.get(image.slice(siteOrigin.length))).status(), image).toBe(200);
    }
    const [trail] = page.data("BreadcrumbList");
    expect(trail.itemListElement).toMatchObject([
      { position: 1, name: "Home", item: siteOrigin },
      { position: 2, name: "Gemstones", item: `${siteOrigin}/gems` },
      { position: 3, name: product.name },
    ]);
  }
  // Claims without evidence are as absent here as on the page.
  const unproven = await read(request, "/gems/demo-tied-price");
  expect(unproven.html).not.toMatch(/Unproven demo origin|Untreated/);
  const home = await read(request, "/");
  expect(home.data("Organization")).toMatchObject([{ name: "Vithana Gems", url: siteOrigin }]);
  expect(home.data("Product")).toEqual([]);
});

test("text from the owner cannot end the script", async ({ request }) => {
  const name = 'Test </script><script>alert("1")</script> & Stone';
  await control("/change-gem", { reference: "VG-003", name });
  try {
    const page = await read(request, "/gems/demo-unspecified");
    expect(page.data("Product")).toMatchObject([{ name }]);
    expect(page.title).toEqual([`${name} (VG-003) | Vithana Gems`]);
    expect(page.html).not.toContain("<script>alert");
  } finally {
    await control("/change-gem", { reference: "VG-003", name: "Demo Unspecified Stone" });
  }
});

test("a hidden sold price is nowhere in the answer", async ({ request }) => {
  // Whole numbers only: the framework's own data may hold a longer one, such as 19999.
  const prices = /99\.99|(?<!\d)9999(?!\d)|31,?000\.50|(?<!\d)3100050(?!\d)/;
  const everywhere = async () => {
    const texts: string[] = [];
    for (const address of ["/gems/demo-sold", "/gems/demo-sold?currency=LKR", "/gems?stock=sold"]) {
      for (const headers of [{ "user-agent": PREVIEW }, { "user-agent": "Googlebot/2.1" }, { rsc: "1" }] as Record<string, string>[]) {
        texts.push(await (await request.get(address, { headers })).text());
      }
    }
    return texts;
  };
  for (const text of await everywhere()) expect(text).toMatch(prices);
  const shown = await read(request, "/gems/demo-sold");
  for (const name of ["description", "og:description", "og:title"]) {
    expect(shown.meta(name)[0]).not.toMatch(prices);
  }
  await control("/set-settings", { soldPriceDisplay: "hide" });
  for (const text of await everywhere()) {
    expect(text).toContain("Demo Sold Garnet");
    expect(text).not.toMatch(prices);
  }
  expect(await sitemap(request)).toContain("/gems/demo-sold");
  await control("/set-settings", {});
});

test("renaming, archiving and withdrawing reach search at once", async ({ request }) => {
  const location = async (address: string) => {
    const answer = await request.get(address, { maxRedirects: 0 });
    return [answer.status(), answer.headers().location ?? null];
  };
  const [old, current] = ["/gems/demo-reserved", "/gems/demo-renamed"];
  await control("/rename-gem", { reference: "VG-004", slug: "demo-renamed" });
  expect(await location(old)).toEqual([308, current]);
  expect(await location(current)).toEqual([200, null]);
  expect((await read(request, current)).canonical).toEqual([siteOrigin + current]);
  let listed = await sitemap(request);
  expect(listed).toContain(current);
  expect(listed).not.toContain(old);
  // Back to the first name: the two addresses must not send visitors in circles.
  await control("/rename-gem", { reference: "VG-004", slug: "demo-reserved" });
  expect(await location(old)).toEqual([200, null]);
  expect(await location(current)).toEqual([308, old]);

  await control("/change-gem", { reference: "VG-004", publication: "archived" });
  await control("/set-content", { key: "faq", draft: startingContent.faq, published: null });
  listed = await sitemap(request);
  expect(listed).not.toContain(old);
  expect(listed).not.toContain("/faq");
  expect(await location(old)).toEqual([404, null]);
  expect(await location(current)).toEqual([404, null]);
  await control("/change-gem", { reference: "VG-004", publication: "published" });
  expect(await sitemap(request)).toContain(old);
});

test("the owner's search title, description and image are used", async ({ request }) => {
  const image = "de3000020000000000000001";
  await publish("terms", {
    blocks: [paragraph],
    seoTitle: "Test search title",
    seoDescription: "Test search description",
    shareImage: image,
  });
  const page = await read(request, "/terms");
  expect(page.title).toEqual(["Test search title | Vithana Gems"]);
  expect(page.meta("og:title")).toEqual(["Test search title"]);
  expect(page.meta("og:description")).toEqual(["Test search description"]);
  expect(page.meta("og:image")[0]).toContain(image);
  expect(page.meta("og:image:alt")).toEqual(["Stand-in 1 for Demo Blue Sapphire"]);
  // Without them, the page speaks for itself and not with the words of another.
  await publish("terms", { title: "Test terms", blocks: [{ type: "heading", text: "One" }, paragraph] });
  const plain = await read(request, "/terms");
  expect(plain.title).toEqual(["Test terms | Vithana Gems"]);
  expect(plain.meta("description")).toEqual([paragraph.text]);
});

test("the icons are served", async ({ request }) => {
  const { html } = await read(request, "/");
  const icons = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)" href="([^"]*)"/g)];
  expect(icons.length).toBeGreaterThanOrEqual(3);
  for (const [, href] of icons) {
    const icon = await request.get(unescape(href));
    expect(icon.status(), href).toBe(200);
    expect(icon.headers()["content-type"], href).toMatch(/^image\//);
  }
});
