import { beforeEach, expect, test, vi } from "vitest";
import { startingContent } from "@/lib/content";
import { defaultStoreSettings, settingKeys, type StoreSettings } from "@/lib/settings";
import { publishContent, saveDraft } from "@/server/admin/content";
import { getEnquiry, listEnquiries } from "@/server/admin/enquiries";
import { addNote, moveEnquiry, setFollowUp } from "@/server/admin/inbox";
import {
  applyRetention,
  countTestimonialHistory,
  eraseEnquiry,
  eraseTestimonialHistory,
  listPrivacyEvents,
  planRetention,
} from "@/server/admin/privacy";
import { getSettingsEditor, updateSettings } from "@/server/admin/settings";
import { requestQuotation, sendMessage } from "@/server/enquiries";
import { Content, ContentVersion } from "@/server/models/content";
import { Enquiry } from "@/server/models/enquiry";
import { PrivacyEvent } from "@/server/models/privacy-event";
import { RateCount } from "@/server/models/rate-count";
import { StoreSettingsModel } from "@/server/models/store-settings";
import { getServerSettings } from "@/server/settings";
import { seedDemoData } from "../../scripts/fixtures";
import { setUpTestDatabase } from "../setup/database";
import { contactInput, quotationInput } from "../setup/enquiry";

vi.mock("@/server/admin/access", () => ({ requireAdmin: async () => {} }));

setUpTestDatabase();
beforeEach(async () => {
  await seedDemoData();
  for (const { collection } of [
    Enquiry,
    RateCount,
    PrivacyEvent,
    Content,
    ContentVersion,
    StoreSettingsModel,
  ]) {
    await collection.deleteMany({});
  }
});

const person = {
  name: "Unusual Person",
  email: "unusual@example.com",
  phone: "+94 77 765 4321",
  message: "Unusual words",
};
async function ask(change: Record<string, unknown> = {}) {
  const answer = await requestQuotation(
    quotationInput({ ...person, offer: "800", ...change }),
    crypto.randomUUID(),
  );
  if (!answer.ok) throw new Error(answer.message);
  return answer.reference;
}
const record = async (reference: string) => (await Enquiry.findOne({ reference }).lean())!;
const erase = (reference: string, reason = "requested") =>
  eraseEnquiry({ reference, reason, confirmed: true });
/** Pretends that nothing has happened to a request for some months. */
const age = async (reference: string, months: number, change: object = {}) => {
  const updatedAt = new Date();
  updatedAt.setUTCMonth(updatedAt.getUTCMonth() - months);
  await Enquiry.collection.updateOne({ reference }, { $set: { updatedAt, ...change } });
};
const choose = async (enquiryRetention: StoreSettings["enquiryRetention"], confirm: boolean) => {
  const { revision, values } = await getSettingsEditor();
  await updateSettings(revision, {
    values: { ...values, enquiryRetention },
    confirmed: Object.fromEntries(
      settingKeys.map((key) => [key, key === "enquiryRetention" && confirm]),
    ),
  });
};

test("removing personal details leaves nothing about the person", async () => {
  const reference = await ask();
  const other = await ask({ name: "Someone Else", email: "else@example.com" });
  await addNote(reference, "Unusual note");
  await setFollowUp(reference, (await record(reference)).revision, "2099-01-01");
  await moveEnquiry(reference, (await record(reference)).revision, "contacted");
  const before = await record(reference);
  await erase(reference);

  const after = await record(reference);
  expect(JSON.stringify(after)).not.toMatch(/unusual|765|LK"/i);
  for (const key of ["submissionKey", "fingerprint"] as const) {
    expect(JSON.stringify(after)).not.toContain(before[key]);
  }
  // What the reports count stays as it was.
  for (const key of ["kind", "state", "quote", "history", "firstContactAt", "createdAt"] as const) {
    expect(after[key], key).toEqual(before[key]);
  }
  expect((await record(other)).name).toBe("Someone Else");

  const view = (await getEnquiry(reference))!;
  expect(view).toMatchObject({ links: [], notes: [], message: null, followUpOn: null });
  expect(view.erasedAt).not.toBeNull();
  const { enquiries } = await listEnquiries({
    kind: "quotation", search: reference, state: "any", from: null, to: null, due: false, page: 1,
  });
  expect(enquiries).toMatchObject([{ name: "Personal details removed" }]);

  const events = await PrivacyEvent.find().lean();
  expect(events).toMatchObject([{ subject: "enquiry", reference, reason: "requested" }]);
  expect((await listPrivacyEvents())[0].text).toBe(`${reference}: The person asked for it`);
});

test("details cannot come back afterwards, and the status still moves", async () => {
  const reference = await ask();
  const { revision } = await record(reference);
  await erase(reference);
  await expect(erase(reference)).rejects.toMatchObject({ code: "not-found" });
  await expect(addNote(reference, "Unusual note")).rejects.toMatchObject({ code: "invalid" });
  await expect(moveEnquiry(reference, revision, "lost")).rejects.toMatchObject({ code: "conflict" });
  await expect(setFollowUp(reference, revision + 1, "2099-01-01")).rejects.toMatchObject({
    code: "invalid",
  });
  await moveEnquiry(reference, revision + 1, "lost");
  expect(await record(reference)).toMatchObject({ state: "lost", notes: [], followUpOn: null });
  expect(await PrivacyEvent.countDocuments()).toBe(1);
});

test("a general message loses its subject and text", async () => {
  const answer = await sendMessage(contactInput({ subject: "Unusual subject" }), "sender");
  if (!answer.ok) throw new Error(answer.message);
  await erase(answer.reference, "unwanted");
  expect(JSON.stringify(await record(answer.reference))).not.toMatch(/unusual|visitor|open/i);
});

test("removal needs a confirmation, a known reason and a plain reference", async () => {
  const reference = await ask();
  for (const input of [
    { reference, reason: "requested" },
    { reference, reason: "requested", confirmed: false },
    { reference, reason: "retention", confirmed: true },
    { reference, reason: person.name, confirmed: true },
    { reference: { $ne: null }, reason: "requested", confirmed: true },
    { reference, reason: "requested", confirmed: true, erasedAt: null },
  ]) {
    await expect(eraseEnquiry(input)).rejects.toMatchObject({ code: "invalid" });
  }
  expect((await record(reference)).name).toBe(person.name);
  expect(await PrivacyEvent.countDocuments()).toBe(0);
});

test("a failure in the middle changes nothing", async () => {
  const reference = await ask();
  vi.spyOn(PrivacyEvent, "create").mockRejectedValueOnce(new Error("offline"));
  await expect(erase(reference)).rejects.toThrow("offline");
  expect((await record(reference)).name).toBe(person.name);
});

test("retention removes nothing until the owner has confirmed a period", async () => {
  const old = await ask();
  await age(old, 40);
  const apply = () => applyRetention({ references: [old], confirmed: true });

  expect(await planRetention()).toMatchObject({ months: null, total: 0, due: [] });
  await expect(apply()).rejects.toMatchObject({ code: "invalid" });

  await choose("24-months", false);
  expect(await planRetention()).toMatchObject({
    months: 24, confirmed: false, total: 1, due: [{ reference: old }],
  });
  await expect(apply()).rejects.toMatchObject({ code: "invalid" });
  expect((await record(old)).name).toBe(person.name);
  expect(await PrivacyEvent.countDocuments()).toBe(0);
});

test("a confirmed period covers only old requests without a planned follow-up", async () => {
  const [old, recent, planned, missed] = [await ask(), await ask(), await ask(), await ask()];
  await age(old, 25);
  await age(recent, 23);
  await age(planned, 25, { followUpOn: "2099-01-01" });
  await age(missed, 26, { followUpOn: "2020-01-01" });
  await choose("24-months", true);
  const plan = await planRetention();
  // The trial run changes nothing and names the oldest first.
  expect(plan).toMatchObject({ confirmed: true, total: 2 });
  expect(plan.due.map(({ reference }) => reference)).toEqual([missed, old]);
  expect(await Enquiry.countDocuments({ erasedAt: { $ne: null } })).toBe(0);

  // Something happened to one of them after the list was shown.
  await addNote(missed, "Called again");
  const all = [old, recent, planned, missed];
  expect(await applyRetention({ references: all, confirmed: true })).toBe(1);
  expect((await record(old)).erasedAt).toBeInstanceOf(Date);
  for (const kept of [recent, planned, missed]) {
    expect((await record(kept)).name).toBe(person.name);
  }
  expect(await PrivacyEvent.find().lean()).toMatchObject([{ reference: old, reason: "retention" }]);
  expect(await planRetention()).toMatchObject({ total: 0 });
});

test("on a leap day the period ends no earlier than it should", async () => {
  await choose("12-months", true);
  const [young, old] = [await ask(), await ask()];
  const changed = (reference: string, time: string) =>
    Enquiry.collection.updateOne({ reference }, { $set: { updatedAt: new Date(time) } });
  // The year before has no 29 February, so its last day of February counts.
  await changed(young, "2027-02-28T18:00:00Z");
  await changed(old, "2027-02-28T06:00:00Z");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2028-02-29T12:00:00Z") });
  try {
    expect(await planRetention()).toMatchObject({ total: 1, due: [{ reference: old }] });
  } finally {
    vi.useRealTimers();
  }
});

test("settings saved before the retention choice existed still work", async () => {
  const { enquiryRetention, ...earlier } = defaultStoreSettings;
  await StoreSettingsModel.collection.insertOne({
    _id: "store" as never, ...earlier, defaultCurrency: "LKR", confirmedAt: {}, revision: 3,
  });
  expect(await getServerSettings()).toEqual({
    ...earlier, enquiryRetention, defaultCurrency: "LKR",
  });
  await choose("12-months", true);
  expect(await getServerSettings()).toMatchObject({
    enquiryRetention: "12-months", defaultCurrency: "LKR",
  });
});

test("earlier testimonials can be deleted once visitors no longer see them", async () => {
  const buyer = {
    quote: "Lovely", name: "Unusual Buyer", place: "Kandy", visible: true, mayQuote: true,
    mayName: true, verification: "Unusual receipt", permission: "Unusual letter",
  };
  const page = (testimonials: object[]) => ({ ...startingContent.testimonials, testimonials });
  await saveDraft("testimonials", 0, page([buyer]));
  await publishContent("testimonials", 1, true);
  const kept = { ...buyer, name: "Other", verification: "Seen", permission: "Asked" };
  await saveDraft("testimonials", 2, page([kept]));
  expect(await countTestimonialHistory()).toEqual({ revision: 3, earlier: 2 });
  const clear = (revision: number) => eraseTestimonialHistory({ revision, confirmed: true });
  await expect(clear(3)).rejects.toMatchObject({ code: "invalid" });
  await expect(clear(2)).rejects.toMatchObject({ code: "conflict" });
  await publishContent("testimonials", 3, true);
  await saveDraft("contact", 0, startingContent.contact);
  await clear(4);

  const left = JSON.stringify([await Content.find().lean(), await ContentVersion.find().lean()]);
  expect(left).not.toContain("Unusual");
  expect(left).toContain("Other");
  expect(await ContentVersion.countDocuments({ key: "contact" })).toBe(1);
  expect(await countTestimonialHistory()).toEqual({ revision: 4, earlier: 0 });
  expect(await PrivacyEvent.find().lean()).toMatchObject([{ subject: "testimonials" }]);
});
