"use client";

import Image from "next/image";
import type { ChangeEvent } from "react";
import {
  socialNetworks,
  type AnyContent,
  type Banner,
  type Block,
  type ContentKey,
  type ContentValues,
  type FooterGroup,
  type NavItem,
  type PageValues,
  type Question,
  type SocialLink,
  type SocialNetwork,
  type Testimonial,
} from "@/lib/content";
import { sitePages, type SitePage } from "@/lib/site";
import type { ContentEditorData } from "@/server/admin/content";
import { SelectField, TextArea, TextField } from "../../ui/form";
import { ItemList } from "./item-list";

/** What every group of fields needs from the editor. */
export type Fields<V> = {
  values: V;
  set: (field: string, value: unknown) => void;
  /** The message for one exact place, such as "blocks.2.text". */
  error: (place: string) => string | undefined;
  photos: ContentEditorData["photos"];
  gems: ContentEditorData["gems"];
};

const textOf = (receive: (value: string) => void) => ({
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    receive(event.target.value),
});

export function ContentFields({
  contentKey,
  ...fields
}: Fields<AnyContent> & { contentKey: ContentKey }) {
  const as = <V,>() => fields as unknown as Fields<V>;
  switch (contentKey) {
    case "brand":
      return <BrandFields {...as<ContentValues["brand"]>()} />;
    case "navigation":
      return <NavigationFields {...as<ContentValues["navigation"]>()} />;
    case "banners":
      return <BannerFields {...as<ContentValues["banners"]>()} />;
    case "featured":
      return <FeaturedFields {...as<ContentValues["featured"]>()} />;
    default:
      return <PageFields {...as<PageValues>()} />;
  }
}

function Tick({
  name,
  label,
  checked,
  error,
  onChange,
}: {
  name: string;
  label: string;
  checked: boolean;
  error?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          name={name}
          checked={checked}
          aria-invalid={error ? true : undefined}
          aria-describedby={error && `${name}-error`}
          onChange={(event) => onChange(event.target.checked)}
          className="size-5 flex-none accent-navy"
        />
        {label}
      </label>
      {error && (
        <p id={`${name}-error`} className="font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Offers approved photographs only. New ones are added at /admin/media. */
function PhotoField({
  name,
  label,
  value,
  photos,
  error,
  onChange,
}: {
  name: string;
  label: string;
  value: string;
  photos: Fields<unknown>["photos"];
  error?: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <SelectField
        name={name}
        label={label}
        hint="Approved photographs from Media."
        value={value}
        error={error}
        options={[
          { value: "", label: "None" },
          ...photos.map((photo) => ({ value: photo.id, label: photo.label })),
        ]}
        {...textOf(onChange)}
      />
      {value && (
        <div className="relative size-32 bg-mist">
          <Image
            // The optimiser has no session, so private files come directly.
            unoptimized
            fill
            src={`/api/admin/media/${value}/file?view=thumb`}
            alt=""
            className="object-contain"
          />
        </div>
      )}
    </div>
  );
}

const newBlocks: { label: string; blank: Block }[] = [
  { label: "Add text", blank: { type: "paragraph", text: "" } },
  { label: "Add heading", blank: { type: "heading", text: "" } },
  { label: "Add list", blank: { type: "list", text: "" } },
  { label: "Add photograph", blank: { type: "photo", photo: "", caption: "" } },
  { label: "Add link", blank: { type: "link", label: "", href: "" } },
];

const LINK_HINT = "Start with / for a page of this site, for example /gems, or with https://.";

function PageFields({ values, set, error, photos }: Fields<PageValues>) {
  return (
    <>
      <TextField
        required
        name="title"
        label="Title"
        value={values.title}
        maxLength={80}
        error={error("title")}
        {...textOf((value) => set("title", value))}
      />
      <ItemList<Block>
        title="Sections"
        noun="section"
        items={values.blocks}
        max={80}
        error={error("blocks")}
        add={newBlocks}
        onChange={(blocks) => set("blocks", blocks)}
      >
        {(block, index, change) => {
          const at = `blocks.${index}`;
          switch (block.type) {
            case "heading":
              return (
                <TextField
                  required
                  name={`${at}.text`}
                  label="Heading"
                  value={block.text}
                  maxLength={120}
                  error={error(`${at}.text`)}
                  {...textOf((text) => change({ ...block, text }))}
                />
              );
            case "photo":
              return (
                <>
                  <PhotoField
                    name={`${at}.photo`}
                    label="Photograph"
                    value={block.photo}
                    photos={photos}
                    error={error(`${at}.photo`)}
                    onChange={(photo) => change({ ...block, photo })}
                  />
                  <TextField
                    name={`${at}.caption`}
                    label="Caption"
                    value={block.caption}
                    maxLength={200}
                    error={error(`${at}.caption`)}
                    {...textOf((caption) => change({ ...block, caption }))}
                  />
                </>
              );
            case "link":
              return (
                <>
                  <TextField
                    required
                    name={`${at}.label`}
                    label="Words of the link"
                    value={block.label}
                    maxLength={80}
                    error={error(`${at}.label`)}
                    {...textOf((label) => change({ ...block, label }))}
                  />
                  <TextField
                    required
                    name={`${at}.href`}
                    label="Where it leads"
                    hint={LINK_HINT}
                    value={block.href}
                    error={error(`${at}.href`)}
                    {...textOf((href) => change({ ...block, href }))}
                  />
                </>
              );
            default:
              return (
                <TextArea
                  required
                  name={`${at}.text`}
                  label={block.type === "list" ? "List" : "Text"}
                  hint={
                    block.type === "list"
                      ? "One point on each line."
                      : "Leave an empty line to start a new paragraph."
                  }
                  rows={5}
                  value={block.text}
                  maxLength={5000}
                  error={error(`${at}.text`)}
                  {...textOf((text) => change({ ...block, text }))}
                />
              );
          }
        }}
      </ItemList>
      {values.questions && (
        <ItemList<Question>
          title="Questions"
          noun="question"
          items={values.questions}
          max={60}
          error={error("questions")}
          add={[{ label: "Add question", blank: { question: "", answer: "", visible: true } }]}
          onChange={(questions) => set("questions", questions)}
        >
          {(entry, index, change) => {
            const at = `questions.${index}`;
            return (
              <>
                <TextField
                  required
                  name={`${at}.question`}
                  label="Question"
                  value={entry.question}
                  maxLength={200}
                  error={error(`${at}.question`)}
                  {...textOf((question) => change({ ...entry, question }))}
                />
                <TextArea
                  required
                  name={`${at}.answer`}
                  label="Answer"
                  value={entry.answer}
                  maxLength={3000}
                  error={error(`${at}.answer`)}
                  {...textOf((answer) => change({ ...entry, answer }))}
                />
                <Tick
                  name={`${at}.visible`}
                  label="Show to visitors"
                  checked={entry.visible}
                  onChange={(visible) => change({ ...entry, visible })}
                />
              </>
            );
          }}
        </ItemList>
      )}
      {values.testimonials && (
        <TestimonialFields items={values.testimonials} set={set} error={error} />
      )}
      <fieldset className="border-t border-line pt-4">
        <legend className="float-left mb-3 w-full text-xl font-semibold">
          Search engines and sharing
        </legend>
        <div className="clear-both flex flex-col gap-5">
          <TextField
            name="seoTitle"
            label="Search title"
            hint="Without it, the title above is used."
            value={values.seoTitle}
            maxLength={70}
            error={error("seoTitle")}
            {...textOf((value) => set("seoTitle", value))}
          />
          <TextArea
            name="seoDescription"
            label="Search description"
            hint="One or two sentences about this page. Without them, its opening text is used."
            rows={2}
            value={values.seoDescription}
            maxLength={200}
            error={error("seoDescription")}
            {...textOf((value) => set("seoDescription", value))}
          />
          <PhotoField
            name="shareImage"
            label="Sharing image"
            value={values.shareImage}
            photos={photos}
            error={error("shareImage")}
            onChange={(value) => set("shareImage", value)}
          />
        </div>
      </fieldset>
    </>
  );
}

const newTestimonial: Testimonial = {
  quote: "",
  name: "",
  place: "",
  // Nothing about a buyer is shown unless somebody decides to.
  visible: false,
  mayQuote: false,
  mayName: false,
  verification: "",
  permission: "",
};

function TestimonialFields({
  items,
  set,
  error,
}: Pick<Fields<unknown>, "set" | "error"> & { items: Testimonial[] }) {
  return (
    <ItemList<Testimonial>
      title="Testimonials"
      noun="testimonial"
      items={items}
      max={60}
      error={error("testimonials")}
      add={[{ label: "Add testimonial", blank: newTestimonial }]}
      onChange={(testimonials) => set("testimonials", testimonials)}
    >
      {(entry, index, change) => {
        const at = `testimonials.${index}`;
        return (
          <>
            <TextArea
              required
              name={`${at}.quote`}
              label="The buyer's words"
              value={entry.quote}
              maxLength={2000}
              error={error(`${at}.quote`)}
              {...textOf((quote) => change({ ...entry, quote }))}
            />
            <Tick
              name={`${at}.mayQuote`}
              label="The buyer allowed me to publish these words"
              checked={entry.mayQuote}
              error={error(`${at}.mayQuote`)}
              onChange={(mayQuote) => change({ ...entry, mayQuote })}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                name={`${at}.name`}
                label="Name to show"
                value={entry.name}
                maxLength={80}
                error={error(`${at}.name`)}
                {...textOf((name) => change({ ...entry, name }))}
              />
              <TextField
                name={`${at}.place`}
                label="Place to show"
                value={entry.place}
                maxLength={80}
                error={error(`${at}.place`)}
                {...textOf((place) => change({ ...entry, place }))}
              />
            </div>
            <Tick
              name={`${at}.mayName`}
              label="The buyer allowed me to publish this name and place"
              checked={entry.mayName}
              error={error(`${at}.mayName`)}
              onChange={(mayName) => change({ ...entry, mayName })}
            />
            <TextArea
              name={`${at}.verification`}
              label="How you know it is genuine"
              marker="private"
              rows={2}
              value={entry.verification}
              maxLength={1000}
              error={error(`${at}.verification`)}
              {...textOf((verification) => change({ ...entry, verification }))}
            />
            <TextArea
              name={`${at}.permission`}
              label="When and how the buyer agreed"
              marker="private"
              rows={2}
              value={entry.permission}
              maxLength={1000}
              error={error(`${at}.permission`)}
              {...textOf((permission) => change({ ...entry, permission }))}
            />
            <Tick
              name={`${at}.visible`}
              label="Show to visitors"
              checked={entry.visible}
              onChange={(visible) => change({ ...entry, visible })}
            />
          </>
        );
      }}
    </ItemList>
  );
}

const networks = Object.entries(socialNetworks).map(([value, { label }]) => ({ value, label }));

function BrandFields({ values, set, error }: Fields<ContentValues["brand"]>) {
  const text = (name: Exclude<keyof typeof values, "social">, label: string, max: number) => ({
    name,
    label,
    value: values[name],
    maxLength: max,
    error: error(name),
    ...textOf((value) => set(name, value)),
  });
  return (
    <>
      <TextField {...text("tagline", "Tagline", 160)} hint="Under the name in the footer." />
      <TextField {...text("email", "Email", 254)} inputMode="email" />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField {...text("phone", "Phone", 30)} hint="With the country code." />
        <TextField {...text("whatsapp", "WhatsApp", 30)} hint="With the country code." />
      </div>
      <TextArea {...text("address", "Address", 300)} rows={3} />
      <TextArea {...text("hours", "Opening hours", 300)} rows={3} />
      <TextField
        {...text("smallPrint", "Small print", 200)}
        hint="The last line of the footer, for example a registration number."
      />
      <ItemList<SocialLink>
        title="Social links"
        noun="social link"
        items={values.social}
        max={10}
        error={error("social")}
        add={[
          { label: "Add social link", blank: { network: "facebook", url: "", verified: false } },
        ]}
        onChange={(social) => set("social", social)}
      >
        {(entry, index, change) => (
          <>
            <SelectField
              name={`social.${index}.network`}
              label="Network"
              value={entry.network}
              options={networks}
              {...textOf((network) =>
                change({ ...entry, network: network as SocialNetwork, verified: false }),
              )}
            />
            <TextField
              required
              name={`social.${index}.url`}
              label="Address"
              hint="The full address of your own account, starting with https://."
              value={entry.url}
              error={error(`social.${index}.url`)}
              {...textOf((url) => change({ ...entry, url, verified: false }))}
            />
            <Tick
              name={`social.${index}.verified`}
              label="I opened this address and it is our own account"
              checked={entry.verified}
              error={error(`social.${index}.verified`)}
              onChange={(verified) => change({ ...entry, verified })}
            />
          </>
        )}
      </ItemList>
    </>
  );
}

const pageOptions = Object.entries(sitePages).map(([value, { label }]) => ({ value, label }));
const newLink: NavItem = { page: "gems", label: sitePages.gems.label };

function LinkList({
  title,
  noun,
  place,
  items,
  max,
  error,
  onChange,
}: {
  title: string;
  noun: string;
  place: string;
  items: NavItem[];
  max: number;
  error: Fields<unknown>["error"];
  onChange: (items: NavItem[]) => void;
}) {
  return (
    <ItemList<NavItem>
      title={title}
      noun={noun}
      items={items}
      max={max}
      error={error(place)}
      add={[{ label: `Add ${noun}`, blank: newLink }]}
      onChange={onChange}
    >
      {(link, index, change) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            name={`${place}.${index}.page`}
            label="Page"
            value={link.page}
            options={pageOptions}
            error={error(`${place}.${index}.page`)}
            {...textOf((page) =>
              change({ page: page as SitePage, label: sitePages[page as SitePage].label }),
            )}
          />
          <TextField
            required
            name={`${place}.${index}.label`}
            label="Words of the link"
            value={link.label}
            maxLength={30}
            error={error(`${place}.${index}.label`)}
            {...textOf((label) => change({ ...link, label }))}
          />
        </div>
      )}
    </ItemList>
  );
}

function NavigationFields({ values, set, error }: Fields<ContentValues["navigation"]>) {
  return (
    <>
      <LinkList
        title="Header links"
        noun="header link"
        place="header"
        items={values.header}
        max={7}
        error={error}
        onChange={(header) => set("header", header)}
      />
      <ItemList<FooterGroup>
        title="Footer groups"
        noun="footer group"
        items={values.footer}
        max={4}
        error={error("footer")}
        add={[{ label: "Add footer group", blank: { title: "", links: [] } }]}
        onChange={(footer) => set("footer", footer)}
      >
        {(group, index, change) => (
          <>
            <TextField
              required
              name={`footer.${index}.title`}
              label="Group title"
              value={group.title}
              maxLength={40}
              error={error(`footer.${index}.title`)}
              {...textOf((title) => change({ ...group, title }))}
            />
            <LinkList
              title={`Links in ${group.title || "this group"}`}
              noun={`link in group ${index + 1}`}
              place={`footer.${index}.links`}
              items={group.links}
              max={12}
              error={error}
              onChange={(links) => change({ ...group, links })}
            />
          </>
        )}
      </ItemList>
    </>
  );
}

const newBanner: Banner = {
  heading: "",
  text: "",
  photo: "",
  linkLabel: "",
  href: "",
  visible: true,
};

function BannerFields({ values, set, error, photos }: Fields<ContentValues["banners"]>) {
  return (
    <ItemList<Banner>
      title="Banners"
      noun="banner"
      items={values.banners}
      max={10}
      error={error("banners")}
      add={[{ label: "Add banner", blank: newBanner }]}
      onChange={(banners) => set("banners", banners)}
    >
      {(entry, index, change) => {
        const at = `banners.${index}`;
        return (
          <>
            <TextField
              required
              name={`${at}.heading`}
              label="Heading"
              value={entry.heading}
              maxLength={100}
              error={error(`${at}.heading`)}
              {...textOf((heading) => change({ ...entry, heading }))}
            />
            <TextArea
              name={`${at}.text`}
              label="Text"
              rows={3}
              value={entry.text}
              maxLength={400}
              error={error(`${at}.text`)}
              {...textOf((text) => change({ ...entry, text }))}
            />
            <PhotoField
              name={`${at}.photo`}
              label="Photograph"
              value={entry.photo}
              photos={photos}
              error={error(`${at}.photo`)}
              onChange={(photo) => change({ ...entry, photo })}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                name={`${at}.linkLabel`}
                label="Words of the link"
                value={entry.linkLabel}
                maxLength={60}
                error={error(`${at}.linkLabel`)}
                {...textOf((linkLabel) => change({ ...entry, linkLabel }))}
              />
              <TextField
                name={`${at}.href`}
                label="Where it leads"
                value={entry.href}
                error={error(`${at}.href`)}
                {...textOf((href) => change({ ...entry, href }))}
              />
            </div>
            <p className="text-slate">{LINK_HINT}</p>
            <Tick
              name={`${at}.visible`}
              label="Show to visitors"
              checked={entry.visible}
              onChange={(visible) => change({ ...entry, visible })}
            />
          </>
        );
      }}
    </ItemList>
  );
}

function FeaturedFields({ values, set, error, gems }: Fields<ContentValues["featured"]>) {
  const { references } = values;
  const unused = gems.find(({ reference }) => !references.includes(reference));
  const known = new Set(gems.map(({ reference }) => reference));
  return (
    <ItemList<string>
      title="Featured stones"
      noun="stone"
      items={references}
      max={12}
      error={error("references")}
      add={unused ? [{ label: "Add stone", blank: unused.reference }] : []}
      onChange={(next) => set("references", next)}
    >
      {(reference, index, change) => (
        <SelectField
          name={`references.${index}`}
          label={`Stone ${index + 1}`}
          value={reference}
          error={error(`references.${index}`)}
          options={[
            ...(known.has(reference)
              ? []
              : [{ value: reference, label: `${reference} (not published)` }]),
            ...gems.map((gem) => ({ value: gem.reference, label: gem.label })),
          ]}
          {...textOf(change)}
        />
      )}
    </ItemList>
  );
}
