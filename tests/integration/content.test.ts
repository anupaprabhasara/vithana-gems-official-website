import { beforeEach, expect, test, vi } from "vitest";
import { startingContent, type ContentKey, type Testimonial } from "@/lib/content";
import { defaultStoreSettings, settingKeys, type StoreSettings } from "@/lib/settings";
import * as categories from "@/server/admin/categories";
import * as content from "@/server/admin/content";
import { getGemEditor } from "@/server/admin/gem-views";
import { setPublication, updateGem } from "@/server/admin/gems";
import { listAssets, withdrawAsset } from "@/server/admin/media";
import { getSettingsEditor, updateSettings } from "@/server/admin/settings";
import {
  getBanners,
  getFeatured,
  getGuides,
  getHome,
  getOwnerPage,
  getShellContent,
  getStandardPage,
  openPages,
  readPublished,
} from "@/server/content";
import { liveNavigation, standardPages } from "@/lib/site";
import { requestQuotation } from "@/server/enquiries";
import { parseCatalogueQuery } from "@/lib/catalogue";
import { searchCatalogue } from "@/server/catalogue";
import { findPublicGem } from "@/server/gems";
import { Asset } from "@/server/models/asset";
import { Category } from "@/server/models/category";
import { Content, ContentVersion } from "@/server/models/content";
import { Enquiry } from "@/server/models/enquiry";
import { Gem } from "@/server/models/gem";
import { StoreSettingsModel } from "@/server/models/store-settings";
import { InventoryError } from "@/server/operations";
import { getServerSettings } from "@/server/settings";
import { seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";
import { quotationInput } from "../setup/enquiry";

vi.mock("@/server/admin/access", () => ({ requireAdmin: async () => {} }));

setUpTestDatabase();
beforeEach(async () => {
  await seedDemoData();
  for (const { collection } of [Content, ContentVersion, StoreSettingsModel, Enquiry]) {
    await collection.deleteMany({});
  }
});

const page = (title: string, ...texts: string[]) => ({
  ...startingContent.terms,
  title,
  blocks: texts.map((text) => ({ type: "paragraph" as const, text })),
});
const save = (key: ContentKey, revision: number, values: unknown) =>
  content.saveDraft(key, revision, values);
const publish = (key: ContentKey, revision: number) => content.publishContent(key, revision, true);
async function refusal(work: Promise<unknown>) {
  const error = await work.then(
    () => null,
    (reason: unknown) => reason,
  );
  if (!(error instanceof InventoryError)) throw error ?? new Error("Nothing was refused");
  return { code: error.code, fields: error.problems.map(({ field }) => field) };
}

test("a draft reaches visitors only when it is published", async () => {
  expect(await readPublished("privacy")).toBeNull();
  const draft = await save("privacy", 0, page("Privacy", "First text"));
  expect(draft).toMatchObject({ revision: 1, state: "unpublished" });
  expect(await readPublished("privacy")).toBeNull();
  expect((await refusal(content.publishContent("privacy", 1, false))).fields).toEqual([
    "confirmed",
  ]);

  expect(await publish("privacy", 1)).toMatchObject({ revision: 2, state: "published" });
  expect(await readPublished("privacy")).toMatchObject(page("Privacy", "First text"));

  expect(await save("privacy", 2, page("Privacy", "Second text"))).toMatchObject({
    state: "changed",
  });
  expect(await readPublished("privacy")).toMatchObject(page("Privacy", "First text"));
  const preview = await content.previewContent("privacy", null);
  expect(preview).toMatchObject({ kind: "page", page: { blocks: [{ text: "Second text" }] } });

  await publish("privacy", 3);
  expect(await readPublished("privacy")).toMatchObject(page("Privacy", "Second text"));
  expect(await content.withdrawContent("privacy", 4)).toMatchObject({ state: "withdrawn" });
  expect(await readPublished("privacy")).toBeNull();
  expect((await refusal(content.withdrawContent("privacy", 5))).fields).toEqual(["published"]);
});

test("an earlier version comes back as a draft, and every step is kept", async () => {
  await save("terms", 0, page("Terms", "One"));
  await publish("terms", 1);
  await save("terms", 2, page("New terms", "Two"));
  await publish("terms", 3);

  const restored = await content.restoreContent("terms", 4, 2);
  expect(restored).toMatchObject({ revision: 5, state: "changed", values: page("Terms", "One") });
  expect(await readPublished("terms")).toMatchObject(page("New terms", "Two"));
  await publish("terms", 5);
  expect(await readPublished("terms")).toMatchObject(page("Terms", "One"));
  expect((await refusal(content.restoreContent("terms", 6, 99))).code).toBe("not-found");

  const { history } = await content.getContentEditor("terms");
  expect(history.map(({ text }) => text)).toEqual([
    "Published. Changed: Title, Sections",
    "Restored from version 2. Changed: Title, Sections",
    "Published. Changed: Title, Sections",
    "Draft saved. Changed: Title, Sections",
    expect.stringMatching(/^Published/),
    "Draft saved. Changed: Sections",
  ]);
  expect(history[0]).toMatchObject({ revision: 6, author: "Administrator" });
  expect(history[0].at).toMatch(/\d{4}/);
  expect(await content.previewContent("terms", 3)).toMatchObject({ page: { title: "New terms" } });
});

test("a change made on an old version is refused, also at the same moment", async () => {
  const results = await Promise.allSettled([
    save("about", 0, page("One", "One")),
    save("about", 0, page("Two", "Two")),
  ]);
  expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
  const lost = results.find(({ status }) => status === "rejected") as PromiseRejectedResult;
  expect(lost.reason).toMatchObject({ code: "conflict" });

  await save("about", 1, page("Three", "Three"));
  for (const work of [
    () => save("about", 1, page("Four", "Four")),
    () => publish("about", 1),
    () => content.restoreContent("about", 1, 1),
  ]) {
    expect((await refusal(work())).code).toBe("conflict");
  }
  expect((await content.getSavedContent("about")).values).toMatchObject({ title: "Three" });
  expect(await ContentVersion.countDocuments({ key: "about" })).toBe(2);
});

test("markup and unsafe links are refused with their exact place", async () => {
  const wrong = {
    ...page("Fine", "Fine", "<script>alert(1)</script>"),
    seoTitle: "<b>Bold</b>",
  };
  wrong.blocks.push({ type: "link", label: "Go", href: "javascript:alert(1)" } as never);
  expect(await refusal(save("about", 0, wrong))).toEqual({
    code: "invalid",
    fields: ["blocks.1.text", "blocks.2.href", "seoTitle"],
  });
  expect(await Content.countDocuments()).toBe(0);
  // A record that got past the forms is not shown either.
  await Content.collection.insertOne({
    _id: "contact" as never,
    draft: {},
    published: { ...startingContent.contact, title: "<script>" },
    revision: 1,
  });
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  expect(await readPublished("contact")).toBeNull();
  expect((await refusal(save("nothing" as ContentKey, 0, {}))).code).toBe("invalid");
});

test("a hidden testimonial and all private notes stay private", async () => {
  const entry: Testimonial = {
    quote: "Shown words",
    name: "",
    place: "",
    visible: true,
    mayQuote: true,
    mayName: false,
    verification: "PRIVATE-PROOF",
    permission: "PRIVATE-PERMISSION",
  };
  const values = (...testimonials: Testimonial[]) => ({
    ...startingContent.testimonials,
    testimonials,
  });
  const hidden = { ...entry, quote: "HIDDEN-WORDS", visible: false };
  await save("testimonials", 0, values(hidden, { ...entry, name: "Not allowed" }));
  expect((await refusal(publish("testimonials", 1))).fields).toEqual(["testimonials.1.mayName"]);
  await save("testimonials", 1, values(hidden, entry));
  await publish("testimonials", 2);
  const seen = JSON.stringify(await content.previewContent("testimonials", null));
  expect(seen).toContain("Shown words");
  expect(seen).not.toMatch(/HIDDEN|PRIVATE/);
});

test("photographs must be approved, and disappear when they are withdrawn", async () => {
  const photo = async (state: "approved" | "quarantined") =>
    String((await Asset.findOne({ kind: "photo", state }).lean())!._id);
  const [approved, waiting] = [await photo("approved"), await photo("quarantined")];
  const spare = await Gem.findOne({ gallery: approved }).lean();
  const banner = (id: string) => ({
    banners: [
      { heading: "Test", text: "", photo: id, linkLabel: "", href: "", visible: true },
      { heading: "HIDDEN", text: "", photo: "", linkLabel: "", href: "", visible: false },
    ],
  });
  await save("banners", 0, banner(waiting));
  expect((await refusal(publish("banners", 1))).fields).toEqual(["banners.0.photo"]);
  await save("banners", 1, banner(approved));
  await publish("banners", 2);
  expect(await getBanners()).toMatchObject([
    { heading: "Test", photo: { url: expect.stringMatching(/^\/photos\//) } },
  ]);

  const { assets } = await listAssets({ state: "approved", page: 1 });
  const listed = assets.find(({ id }) => id === approved)!;
  expect(listed.usedBy).toContain("Home page banners");
  // It is the cover of a listing as well, which protects it.
  await setPublication(String(spare!._id), spare!.revision, "draft");
  await withdrawAsset(approved, listed.revision);
  expect(await getBanners()).toMatchObject([{ heading: "Test", photo: null }]);
});

test("featured stones keep the owner's order while they are available", async () => {
  const shown = async () => (await getFeatured()).map(({ reference }) => reference);
  // Until a list is published, the ticked stones stand in.
  expect(await shown()).toEqual(["VG-001"]);
  await save("featured", 0, { references: ["VG-006"] });
  expect((await refusal(publish("featured", 1))).fields).toEqual(["references.0"]);
  await save("featured", 1, { references: ["VG-003", "VG-002", "VG-001"] });
  await publish("featured", 2);
  expect(await shown()).toEqual(["VG-003", "VG-002", "VG-001"]);
  await Gem.updateOne({ reference: "VG-002" }, { stock: "sold" });
  expect(await shown()).toEqual(["VG-003", "VG-001"]);
});

test("the standard text shows until the owner publishes another", async () => {
  expect(await getStandardPage("contact")).toMatchObject({ title: "Contact" });
  await save("contact", 0, { ...startingContent.contact, title: "Write to us" });
  expect(await getStandardPage("contact")).toMatchObject({ title: "Contact" });
  await publish("contact", 1);
  expect(await getStandardPage("contact")).toMatchObject({ title: "Write to us" });
});

const choose = async (
  change: Partial<StoreSettings>,
  confirmed: Partial<Record<keyof StoreSettings, boolean>> = {},
) => {
  const { revision, values } = await getSettingsEditor();
  const ticks = Object.fromEntries(settingKeys.map((key) => [key, confirmed[key] ?? false]));
  await updateSettings(revision, { values: { ...values, ...change }, confirmed: ticks });
};

test("a confirmation is separate from the choice and does not outlive it", async () => {
  expect(await getSettingsEditor()).toMatchObject({ revision: 0, values: defaultStoreSettings });
  await choose({}, { defaultCurrency: true });
  const first = await getSettingsEditor();
  expect(first).toMatchObject({ revision: 1, values: defaultStoreSettings });
  expect(first.confirmedAt.defaultCurrency).not.toBeNull();
  expect(first.confirmedAt.soldPriceDisplay).toBeNull();

  await choose({ soldPriceDisplay: "hide" }, { defaultCurrency: true });
  expect((await getSettingsEditor()).confirmedAt).toEqual(first.confirmedAt);
  await choose({ defaultCurrency: "LKR" });
  expect((await getSettingsEditor()).confirmedAt.defaultCurrency).toBeNull();

  const input = { values: defaultStoreSettings, confirmed: {} };
  expect((await refusal(updateSettings(3, input))).code).toBe("invalid");
  const stale = { ...input, confirmed: Object.fromEntries(settingKeys.map((key) => [key, true])) };
  expect((await refusal(updateSettings(1, stale))).code).toBe("conflict");
  const both = await Promise.allSettled([updateSettings(3, stale), updateSettings(3, stale)]);
  expect(both.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
});

test("currency, phone and sold prices follow the settings at once", async () => {
  const sold = async () => {
    const found = await findPublicGem("demo-sold");
    const { gems } = await searchCatalogue(parseCatalogueQuery({ q: "VG-005" }), {
      currency: "USD",
    });
    const listed = gems.find(({ reference }) => reference === "VG-005");
    return [found?.kind === "gem" && found.gem.prices, listed!.prices];
  };
  const withoutPhone = () => requestQuotation(quotationInput({ phone: "" }), crypto.randomUUID());
  expect(await sold()).toEqual([expect.anything(), expect.anything()]);
  expect(await withoutPhone()).toMatchObject({ ok: false });

  await choose({
    defaultCurrency: "LKR",
    phoneOrWhatsApp: "optional-for-email-reply",
    soldPriceDisplay: "hide",
  });
  expect(await getServerSettings()).toMatchObject({ defaultCurrency: "LKR" });
  expect(await sold()).toEqual([null, null]);
  expect(await withoutPhone()).toMatchObject({ ok: true });
});

test("the product range limits new publications and keeps existing ones", async () => {
  const garnets = (await Category.findOne({ slug: "demo-garnets" }).lean())!;
  await categories.updateCategory(String(garnets._id), garnets.revision, {
    name: garnets.name,
    slug: garnets.slug,
    description: "",
    active: true,
    otherProducts: true,
  });
  const gem = async (reference: string) => (await Gem.findOne({ reference }).lean())!;
  const move = async (reference: string, to: "draft" | "published") => {
    const { _id, revision } = await gem(reference);
    return setPublication(String(_id), revision, to);
  };
  // A public listing in that category stays, and can still be edited.
  expect(await findPublicGem("demo-unspecified")).toMatchObject({ kind: "gem" });
  const { _id, revision } = await gem("VG-003");
  await updateGem(String(_id), revision, { colour: "Grey" });
  expect((await gem("VG-003")).publication).toBe("published");

  // Nothing new may join it, neither a draft nor a public stone from elsewhere.
  await move("VG-004", "draft");
  expect((await refusal(move("VG-004", "published"))).fields).toEqual(["category"]);
  const editor = (await getGemEditor(String((await gem("VG-004"))._id)))!;
  expect(editor.problems.map(({ field }) => field)).toEqual(["category"]);
  const other = await gem("VG-002");
  const join = updateGem(String(other._id), other.revision, { category: String(garnets._id) });
  expect((await refusal(join)).fields).toEqual(["category"]);

  await choose({ launchInventory: "approved-categories" });
  await move("VG-004", "published");
  // Going back takes nothing away.
  await choose({ launchInventory: "individual-cut-and-polished" });
  expect(await findPublicGem("demo-reserved")).toMatchObject({ kind: "gem" });
});

test("a link to a stone is left out while the stone is not listed", async () => {
  const link = (href: string) => ({
    heading: href,
    text: "",
    photo: "",
    linkLabel: "Look",
    href,
    visible: true,
  });
  const stone = "/gems/demo-blue-sapphire?currency=LKR";
  await save("banners", 0, { banners: [link(stone), link("/gems/missing"), link("/gems")] });
  await publish("banners", 1);
  const works = async () => (await getBanners()).map((banner) => banner.link !== null);
  expect(await works()).toEqual([true, false, true]);
  // A sold stone keeps its page.
  await Gem.updateOne({ reference: "VG-001" }, { stock: "sold" });
  expect(await works()).toEqual([true, false, true]);
  await Gem.updateOne({ reference: "VG-001" }, { publication: "archived" });
  expect(await works()).toEqual([false, false, true]);
});

test("the home page shows each available stone once and adapts to what is left", async () => {
  const references = (gems: { reference: string }[]) => gems.map(({ reference }) => reference);
  const home = await getHome();
  expect(home.lead?.reference).toBe("VG-001");
  expect(home.featured).toEqual([]);
  expect(references(home.newest)).toEqual(["VG-003", "VG-002"]);
  expect(home.categories.map(({ name }) => name)).toEqual(["Demo Sapphires", "Demo Garnets"]);
  expect(home).toMatchObject({ banners: [], guides: [], testimonial: null });

  await Gem.updateOne({ reference: "VG-001" }, { stock: "sold" });
  const later = await getHome();
  expect(later.lead?.reference).toBe("VG-003");
  expect(references(later.newest)).toEqual(["VG-002"]);

  await Gem.updateMany({}, { stock: "sold" });
  expect(await getHome()).toMatchObject({ lead: null, featured: [], newest: [] });
  await Gem.updateMany({}, { publication: "draft" });
  expect(await getHome()).toMatchObject({ lead: null, categories: [] });
});

test("the owner's photograph takes the place of a stone", async () => {
  const photo = String((await Asset.findOne({ kind: "photo", state: "approved" }).lean())!._id);
  await save("home", 0, {
    ...startingContent.home,
    blocks: [{ type: "photo", photo, caption: "" }],
  });
  await publish("home", 1);
  const home = await getHome();
  expect(home.lead).toBeNull();
  expect(references(home.featured)).toEqual(["VG-001"]);
  await Asset.updateOne({ _id: photo }, { state: "withdrawn" });
  expect((await getHome()).page.blocks).toEqual([]);
  expect((await getHome()).lead).not.toBeNull();

  function references(gems: { reference: string }[]) {
    return gems.map(({ reference }) => reference);
  }
});

test("guides and a testimonial appear once they are published and allowed", async () => {
  await save("buyingGuide", 0, { ...page("How to choose", "Text"), seoDescription: "In short." });
  expect(await getGuides()).toEqual([]);
  await publish("buyingGuide", 1);
  expect(await getGuides()).toEqual([
    { href: "/buying-guide", title: "How to choose", text: "In short." },
  ]);

  const entry: Testimonial = {
    quote: "Test words",
    name: "Test Buyer",
    place: "Test Town",
    visible: true,
    mayQuote: true,
    mayName: true,
    verification: "PRIVATE",
    permission: "PRIVATE",
  };
  const testimonials = [
    { ...entry, quote: "HIDDEN", visible: false },
    entry,
  ];
  await save("testimonials", 0, { ...startingContent.testimonials, testimonials });
  expect((await getHome()).testimonial).toBeNull();
  await publish("testimonials", 1);
  expect((await getHome()).testimonial).toEqual({
    quote: "Test words",
    name: "Test Buyer",
    place: "Test Town",
  });
});

test("a page and every link to it exist only while it is published", async () => {
  const links = async () => {
    const { header, menu, footer } = (await getShellContent(liveNavigation)).links;
    return [...header, ...menu, ...footer.flatMap(({ links }) => links)].map(({ href }) => href);
  };
  await save("contact", 0, {
    ...startingContent.contact,
    blocks: [{ type: "link", label: "Read more", href: "/authenticity" }],
  });
  await publish("contact", 1);
  const contactLinks = async () => (await getStandardPage("contact")).blocks.length;

  await save("authenticity", 0, page("DRAFT-TITLE", "DRAFT-TEXT"));
  expect(await getOwnerPage("authenticity")).toBeNull();
  expect(await openPages()).toEqual(standardPages);
  expect(await links()).not.toContain("/authenticity");
  expect(await contactLinks()).toBe(0);

  await publish("authenticity", 1);
  await save("authenticity", 2, page("NEWER-TITLE", "NEWER-TEXT"));
  expect(await getOwnerPage("authenticity")).toMatchObject({
    page: { title: "DRAFT-TITLE" },
    publishedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
  });
  expect(await openPages()).toEqual([...standardPages, "authenticity"]);
  expect((await links()).filter((href) => href === "/authenticity")).toHaveLength(3);
  expect(await contactLinks()).toBe(1);

  await content.withdrawContent("authenticity", 3);
  expect(await getOwnerPage("authenticity")).toBeNull();
  expect(await links()).not.toContain("/authenticity");
  expect(await contactLinks()).toBe(0);
});

test("the owner is told what is missing until it is published", async () => {
  const missing = async () => (await content.listMissingContent()).map(({ key }) => key);
  expect(await missing()).toEqual([
    "about", "buyingGuide", "authenticity", "faq", "shippingReturns", "privacy", "terms",
    "brand", "home",
  ]);
  await save("terms", 0, page("Terms", "Own text"));
  expect(await missing()).toContain("terms");
  await publish("terms", 1);
  expect(await missing()).not.toContain("terms");
  // Publishing a suggestion as it stands does not count as finished.
  await publish("privacy", 0);
  expect(await missing()).toContain("privacy");
  await save("brand", 0, { ...startingContent.brand, address: "Test address" });
  await publish("brand", 1);
  expect(await missing()).toContain("brand");
  await save("brand", 2, { ...startingContent.brand, email: "shop@example.com" });
  await publish("brand", 3);
  expect(await missing()).not.toContain("brand");
});
