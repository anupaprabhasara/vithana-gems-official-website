"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { GalleryFrame } from "@/components/gem/gallery-frame";
import {
  GemCard,
  gemGridStyles,
  GemGridSkeleton,
} from "@/components/gem/gem-card";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { buttonStyles, textLinkStyles } from "@/components/ui/button";
import { EmptyState, Notice, RetryMessage } from "@/components/ui/feedback";
import { ActiveFilters, FilterGroup } from "@/components/ui/filters";
import { SelectField, TextArea, TextField } from "@/components/ui/form";
import { sitePages } from "@/lib/site";
import { demoGem, demoStates } from "./demo-gem";

const colours = [
  { value: "blue", label: "Blue" },
  { value: "pink", label: "Pink" },
  { value: "padparadscha", label: "Pinkish orange (padparadscha)" },
];

export function Preview() {
  return (
    <div className="shell flex flex-col gap-16 py-8">
      <div>
        <Breadcrumbs
          trail={[sitePages.home, sitePages.gems]}
          current={demoGem.name}
        />
        <h1 className="mt-4 text-5xl font-medium">Component preview</h1>
        <p className="mt-3 max-w-prose text-slate">
          Development only, with one synthetic stone. The header and footer show
          the finished navigation, so most links lead to pages that do not exist
          yet.
        </p>
      </div>
      <Section title="Product cards">
        <div className={gemGridStyles}>
          {demoStates.map(({ note, gem }) => (
            <div key={note}>
              <p className="mb-2 text-slate">{note}</p>
              <GemCard gem={gem} headingLevel="h3" />
            </div>
          ))}
        </div>
      </Section>
      <Section title="Loading">
        <GemGridSkeleton count={3} />
      </Section>
      <Section title="Gallery frame">
        <div className="max-w-xl">
          <GalleryFrame photo={demoGem.cover} sizes="36rem" />
        </div>
      </Section>
      <Section title="Buttons and links">
        <ButtonsDemo />
      </Section>
      <Section title="Filters">
        <FiltersDemo />
      </Section>
      <Section title="Form">
        <FormDemo />
      </Section>
      <Section title="Feedback">
        <Notice title="This stone is on hold">
          A reserved stone cannot be quoted.
        </Notice>
        <RetryDemo />
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-6">
      <h2 className="border-b border-line pb-2 text-3xl font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function ButtonsDemo() {
  const [presses, setPresses] = useState(0);
  const press = () => setPresses((count) => count + 1);
  return (
    <div className="flex flex-wrap items-center gap-4">
      <button type="button" onClick={press} className={buttonStyles.primary}>
        Primary
      </button>
      <button type="button" onClick={press} className={buttonStyles.secondary}>
        Secondary
      </button>
      <button type="button" disabled className={buttonStyles.primary}>
        Disabled
      </button>
      <a href="#main" className={textLinkStyles}>
        Text link
      </a>
      <span role="status">Pressed {presses} times</span>
    </div>
  );
}

function FiltersDemo() {
  const [selected, setSelected] = useState(["blue"]);
  return (
    <div className="flex max-w-md flex-col gap-4">
      <ActiveFilters
        filters={colours.filter(({ value }) => selected.includes(value))}
        onRemove={(value) =>
          setSelected(selected.filter((item) => item !== value))
        }
        onClear={() => setSelected([])}
      />
      <FilterGroup
        title="Colour"
        name="colour"
        options={colours}
        selected={selected}
        onChange={setSelected}
      />
      {selected.length === 0 && (
        <EmptyState
          title="No gemstones match"
          action={
            <button
              type="button"
              onClick={() => setSelected(["blue"])}
              className={buttonStyles.secondary}
            >
              Reset filters
            </button>
          }
        >
          <p>Try removing a filter or searching for something broader.</p>
        </EmptyState>
      )}
    </div>
  );
}

function FormDemo() {
  const [result, setResult] = useState<"error" | "success">();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("name");
    setResult(String(name).trim() ? "success" : "error");
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex max-w-xl flex-col gap-5"
    >
      {result === "error" && (
        <Notice tone="error" title="Please check the form">
          Your name is missing.
        </Notice>
      )}
      {result === "success" && (
        <Notice tone="success" title="The form is complete">
          This preview sends nothing.
        </Notice>
      )}
      <TextField
        label="Your name"
        name="name"
        required
        autoComplete="off"
        error={result === "error" ? "Enter your name." : undefined}
      />
      <TextField
        label="Your offer"
        name="offer"
        inputMode="decimal"
        hint="Numbers only, in the currency shown."
      />
      <SelectField
        label="Reply by"
        name="reply"
        options={[
          { value: "email", label: "Email" },
          { value: "phone", label: "Phone" },
        ]}
      />
      <TextArea label="Message" name="message" />
      <button type="submit" className={`${buttonStyles.primary} self-start`}>
        Check form
      </button>
    </form>
  );
}

function RetryDemo() {
  const [failed, setFailed] = useState(true);
  return failed ? (
    <RetryMessage
      message="We could not load these gemstones."
      onRetry={() => setFailed(false)}
    />
  ) : (
    <Notice tone="success" title="Loaded on the second try" />
  );
}
