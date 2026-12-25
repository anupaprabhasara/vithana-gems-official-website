"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type SubmitEvent } from "react";
import { QUOTATION_KEY } from "@/lib/catalogue";
import { countryNames } from "@/lib/countries";
import {
  contactMethodLabels,
  contactMethods,
  MESSAGE_LENGTH,
  phoneNeeded,
  quotationProblems,
} from "@/lib/enquiry";
import type { PublicGem } from "@/lib/gem";
import { formatMoney } from "@/lib/money";
import type { StoreSettings } from "@/lib/settings";
import { useCurrency } from "../currency";
import { GalleryFrame } from "../gem/gallery-frame";
import { buttonStyles } from "../ui/button";
import { Notice } from "../ui/feedback";
import { SelectField, TextArea, TextField } from "../ui/form";
import { Receipt, RefusalNotice, SendButton, SpamTrap } from "./form-parts";
import { useEnquiry } from "./use-enquiry";

type Props = {
  gem: Pick<PublicGem, "reference" | "name" | "cover" | "prices" | "quotable">;
  phoneRule: StoreSettings["phoneOrWhatsApp"];
};

const countries = [
  { value: "", label: "Choose a country" },
  ...Object.entries(countryNames).map(([value, label]) => ({ value, label })),
];
const methods = contactMethods.map((value) => ({ value, label: contactMethodLabels[value] }));

/**
 * The way to ask for a quotation. A stone that is reserved or sold offers none,
 * but a form already in use stays, so nothing typed disappears with the stone.
 * An address made by `quotationHref` opens the form at once.
 */
export function QuotationRequest(props: Props) {
  const [open, setOpen] = useState(false);
  const asked = useSearchParams().get(QUOTATION_KEY) === "quotation";
  if (asked && !open && props.gem.quotable) setOpen(true);
  if (open) return <QuotationForm {...props} />;
  if (!props.gem.quotable) return null;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className={`${buttonStyles.primary} w-full lg:w-auto`}
    >
      Request a quotation
    </button>
  );
}

function QuotationForm({ gem, phoneRule }: Props) {
  const router = useRouter();
  const { form, send, sending, refused, problems, forgive, reference } =
    useEnquiry("/api/quotations");
  const { currency } = useCurrency();
  const [refreshing, startRefresh] = useTransition();
  const [method, setMethod] = useState<string>("email");
  const [offer, setOffer] = useState("");
  const [notice, setNotice] = useState<{ title: string; text: string } | null>(null);
  /** The prices and currency that the visitor has been looking at. */
  const [seen, setSeen] = useState({ currency, prices: gem.prices });
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const listed = gem.prices?.[currency] ?? null;
  const priceChanged =
    listed !== null && seen.prices !== null && seen.prices[currency] !== listed;

  // An offer belongs to one currency and one listed price.
  if (listed !== null && (priceChanged || seen.currency !== currency)) {
    setSeen({ currency, prices: gem.prices });
    setOffer("");
    const cleared = offer.trim() !== "";
    const old = `Your offer of ${seen.currency} ${offer.trim()} was cleared.`;
    if (priceChanged) {
      setNotice({
        title: `The listed price is now ${formatMoney(listed, currency)}`,
        text: `${cleared ? `${old} ` : ""}Please check the price before you send your request.`,
      });
    } else {
      setNotice(
        cleared
          ? { title: `Prices are now in ${currency}`, text: `${old} Enter a new one if you wish.` }
          : null,
      );
    }
  }

  if (reference) {
    return (
      <Receipt title="Your quotation request has been received" reference={reference}>
        The seller will reply to you personally. The stone is not held for you in the
        meantime.
      </Receipt>
    );
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = {
      ...Object.fromEntries(new FormData(event.currentTarget)),
      reference: gem.reference,
      currency,
      seenPriceMinor: listed,
    };
    const answer = await send(values, (request) =>
      quotationProblems(request, phoneRule),
    );
    if (answer && !answer.ok && ["price-changed", "unavailable"].includes(answer.code)) {
      // Brings the new price or state. What was typed stays.
      startRefresh(() => router.refresh());
    }
  }

  return (
    <form
      ref={form}
      // Never puts personal details in an address, even without JavaScript.
      method="post"
      noValidate
      onSubmit={submit}
      onChange={forgive}
      aria-labelledby="quotation-heading"
      className="relative flex max-w-xl flex-col gap-5 border-t border-gold pt-6"
    >
      <h2
        ref={heading}
        id="quotation-heading"
        tabIndex={-1}
        className="text-3xl font-semibold outline-none"
      >
        Request a quotation
      </h2>
      <div className="flex gap-4">
        <div className="w-24 flex-none">
          <GalleryFrame photo={gem.cover} sizes="6rem" />
        </div>
        <div className="min-w-0">
          <p className="text-slate">{gem.reference}</p>
          <p className="font-semibold wrap-anywhere">{gem.name}</p>
          {listed !== null && (
            <p className="tabular-nums">Listed at {formatMoney(listed, currency)}</p>
          )}
        </div>
      </div>
      <p className="text-slate">
        Sending a request does not hold or reserve the stone.
      </p>

      <TextField label="Full name" name="name" required autoComplete="name" error={problems.name} />
      <TextField
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="email"
        error={problems.email}
      />
      <SelectField
        label="Country"
        name="country"
        autoComplete="country"
        required
        defaultValue=""
        options={countries}
        error={problems.country}
      />
      <SelectField
        label="How should we reply?"
        name="contactMethod"
        value={method}
        onChange={(event) => setMethod(event.target.value)}
        options={methods}
        error={problems.contactMethod}
      />
      <TextField
        label="Phone or WhatsApp number"
        name="phone"
        type="tel"
        required={phoneNeeded(phoneRule, method)}
        autoComplete="tel"
        hint="With the country code, for example +94 77 123 4567."
        error={problems.phone}
      />
      <TextField
        label={`Your offer in ${currency}`}
        name="offer"
        inputMode="decimal"
        autoComplete="off"
        maxLength={24}
        value={offer}
        onChange={(event) => setOffer(event.target.value)}
        hint="Leave this empty to ask for a quotation without an offer."
        error={problems.offer}
      />
      <TextArea
        label="Message"
        name="message"
        maxLength={MESSAGE_LENGTH}
        error={problems.message}
      />
      <SpamTrap />
      <p className="text-slate">
        Your contact details are used to answer this request.
      </p>
      {notice && <Notice title={notice.title}>{notice.text}</Notice>}
      {gem.quotable ? (
        <RefusalNotice refused={refused} />
      ) : (
        <Notice tone="error" title="This gemstone is no longer available">
          Nothing was sent. Your details stay here while this page is open.
        </Notice>
      )}
      <SendButton sending={sending} disabled={refreshing || !gem.quotable}>
        Send request
      </SendButton>
    </form>
  );
}
