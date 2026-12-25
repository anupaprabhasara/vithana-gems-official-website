import "server-only";
import { createHash, randomInt } from "node:crypto";
import type { ClientSession } from "mongoose";
import {
  contactSchema,
  fieldProblems,
  PHONE_MISSING,
  phoneNeeded,
  quotationSchema,
  type EnquiryAnswer,
  type EnquiryKind,
  type FieldProblems,
  type QuotationInput,
  type Refusal,
} from "@/lib/enquiry";
import { connectDatabase } from "./database";
import { loadRelations } from "./gems";
import { Enquiry, type EnquiryRecord, type QuoteSnapshot } from "./models/enquiry";
import { Gem } from "./models/gem";
import { inTransaction, InventoryError } from "./operations";
import { toPublicGem } from "./public-gem";
import { withinHourlyLimit } from "./rate-limit";
import { getServerSettings } from "./settings";

/** Generous for a person who asks about several stones. */
const HOURLY_LIMIT = { address: 20, email: 10 };

type Details = Pick<EnquiryRecord, "name" | "email"> & Partial<EnquiryRecord>;

/** Asks for a price for one available stone. Never changes its stock. */
export async function requestQuotation(
  input: unknown,
  address: string,
): Promise<EnquiryAnswer> {
  const parsed = quotationSchema.safeParse(input);
  if (!parsed.success) return invalid(fieldProblems(parsed.error));
  const { submissionKey, ...request } = parsed.data;
  const { name, email, country, phone, contactMethod, message } = request;

  return submit("quotation", submissionKey, request, address, async () => {
    const settings = await getServerSettings();
    if (!phone && phoneNeeded(settings.phoneOrWhatsApp, contactMethod)) {
      return invalid({ phone: PHONE_MISSING });
    }
    return async (session) => {
      const quote = await takeSnapshot(request, session);
      if ("ok" in quote) return quote;
      return {
        name,
        email,
        country,
        phone,
        contactMethod,
        message: message || null,
        quote,
      };
    };
  });
}

/** A general message, about no stone in particular. */
export async function sendMessage(
  input: unknown,
  address: string,
): Promise<EnquiryAnswer> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return invalid(fieldProblems(parsed.error));
  const { submissionKey, ...request } = parsed.data;
  const { name, email, subject, message } = request;
  return submit("contact", submissionKey, request, address, async () => async () => ({
    name,
    email,
    subject,
    message,
  }));
}

type Build = (session: ClientSession) => Promise<Details | Refusal>;

/**
 * Saves a request once. An identical repeat gets the first answer again, even
 * when the stone has been sold or the sender has reached the limit since.
 */
async function submit(
  kind: EnquiryKind,
  submissionKey: string,
  request: { email: string },
  address: string,
  prepare: () => Promise<Build | Refusal>,
): Promise<EnquiryAnswer> {
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([kind, request]))
    .digest("hex");
  await connectDatabase();
  const earlier = await findEarlier(submissionKey, fingerprint);
  if (earlier) return earlier;

  const allowed =
    (await withinHourlyLimit(`address:${address}`, HOURLY_LIMIT.address)) &&
    (await withinHourlyLimit(`email:${request.email.toLowerCase()}`, HOURLY_LIMIT.email));
  if (!allowed) {
    return refusal("too-many", "Too many requests were sent. Please try again in an hour.");
  }

  const build = await prepare();
  if (typeof build !== "function") return build;

  const save = () =>
    inTransaction(async (session): Promise<EnquiryAnswer> => {
      // Of two clicks at the same moment, the second one ends here.
      const earlier = await findEarlier(submissionKey, fingerprint, session);
      if (earlier) return earlier;
      const details = await build(session);
      if ("ok" in details) return details;
      const reference = newReference(kind);
      await Enquiry.create(
        [{ ...details, kind, reference, submissionKey, fingerprint }],
        { session },
      );
      return { ok: true, reference };
    });
  try {
    return await save();
  } catch (error) {
    // The same key was saved a moment ago, or the random reference was taken.
    if (error instanceof InventoryError && error.code === "duplicate") return save();
    throw error;
  }
}

async function findEarlier(
  submissionKey: string,
  fingerprint: string,
  session: ClientSession | null = null,
): Promise<EnquiryAnswer | null> {
  const earlier = await Enquiry.findOne({ submissionKey })
    .select({ reference: 1, fingerprint: 1 })
    .session(session)
    .lean();
  if (!earlier) return null;
  return earlier.fingerprint === fingerprint
    ? { ok: true, reference: earlier.reference }
    : refusal("key-reused", "This request was already sent with other details.");
}

/**
 * Reads the stone and marks it in one step, and only while it is available at
 * the price the visitor saw. Because it writes to the gem, a sale or a new
 * price at the same moment conflicts, and MongoDB makes one of the two retry.
 */
async function takeSnapshot(
  request: Omit<QuotationInput, "submissionKey">,
  session: ClientSession,
): Promise<QuoteSnapshot | Refusal> {
  const { reference, currency, seenPriceMinor, offer } = request;
  const available = { reference, publication: "published", stock: "available" } as const;
  const price = currency === "USD" ? "priceUsdMinor" : "priceLkrMinor";
  const gem = await Gem.findOneAndUpdate(
    { ...available, [price]: seenPriceMinor },
    { $inc: { quotationCount: 1 } },
    { session, timestamps: false, returnDocument: "after" },
  ).lean();
  if (!gem) {
    return (await Gem.exists(available).session(session))
      ? refusal("price-changed", "The price changed while you were writing. Nothing was sent.")
      : refusal("unavailable", "This gemstone is no longer available. Nothing was sent.");
  }
  // The same rules as on the page decide which claims were on show.
  const shown = toPublicGem(gem, await loadRelations(gem, session), {
    soldPriceDisplay: "show-last-listed",
  });
  const listedMinor = shown?.prices?.[currency];
  if (!shown || !listedMinor) throw new Error("A published gem has no price.");
  return {
    gem: gem._id,
    gemRevision: gem.revision,
    currency,
    listedMinor,
    offerMinor: offer,
    reference: shown.reference,
    slug: shown.slug,
    name: shown.name,
    type: shown.type,
    caratMilli: shown.caratMilli,
    colour: shown.colour,
    shape: shown.shape,
    origin: shown.origin,
    treatment: shown.treatment,
    classification: shown.classification,
  };
}

/** Easy to read aloud: no vowels, and nothing that looks like something else. */
const SYMBOLS = "23456789BCDFGHJKMNPQRSTVWXYZ";

function newReference(kind: EnquiryKind): string {
  const code = Array.from({ length: 8 }, () => SYMBOLS[randomInt(SYMBOLS.length)]).join("");
  return `${kind === "quotation" ? "Q" : "M"}-${code.slice(0, 4)}-${code.slice(4)}`;
}

const refusal = (code: Refusal["code"], message: string): Refusal => ({
  ok: false,
  code,
  message,
});

const invalid = (problems: FieldProblems): Refusal => ({
  ...refusal("invalid", "Some details are missing or not valid."),
  problems,
});
