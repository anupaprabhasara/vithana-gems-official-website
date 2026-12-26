"use client";

import { useRouter } from "next/navigation";
import {
  startTransition,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { addGem, saveGem } from "@/app/admin/(signed-in)/gems/actions";
import {
  classificationLabels,
  transparencyLabels,
  treatmentLabels,
} from "@/lib/gem";
import {
  gemFormLabels,
  suggestSlug,
  toGemInput,
  type GemForm,
  type GemFormField,
  type SavedGem,
} from "@/lib/gem-form";
import type { CategoryView } from "@/server/admin/categories";
import type { Problem } from "@/server/operations";
import { buttonStyles } from "../../ui/button";
import { Notice } from "../../ui/feedback";
import { SelectField, TextArea, TextField, type Option } from "../../ui/form";
import { LOST_CONNECTION } from "../media/use-task";
import { useUnsavedWarning } from "../use-unsaved-warning";
import { ConflictNotice } from "./conflict-notice";
import { DuplicateControl, PublicationControls, StockControls } from "./listing-controls";

const UNKNOWN = { value: "", label: "Not specified" };
const options = (labels: Record<string, string>): Option[] => [
  UNKNOWN,
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
];
const FOR_PUBLISHING = "needed to publish";

type TextFieldName = {
  [F in GemFormField]: GemForm[F] extends string ? F : never;
}[GemFormField];

export function GemEditor({
  loaded,
  problems,
  categories,
  files,
  photographs,
  report,
}: {
  loaded: SavedGem;
  /** What is missing before publication. */
  problems: Problem[];
  categories: CategoryView[];
  /** Private files that can prove a claim. */
  files: { id: string; name: string }[];
  photographs?: ReactNode;
  report?: ReactNode;
}) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLDivElement>(null);
  const [pending, start] = useTransition();
  /** The newest version an action returned. The page itself may be newer. */
  const [returned, setReturned] = useState<SavedGem | null>(null);
  const saved = returned && returned.revision > loaded.revision ? returned : loaded;
  /** The version the edits below were made on. */
  const [base, setBase] = useState(saved);
  const [edits, setEdits] = useState<Partial<GemForm>>({});
  const [conflict, setConflict] = useState(false);
  const [reference, setReference] = useState("");
  const [refusals, setRefusals] = useState<Problem[]>([]);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  /** The field to go to, or "" for the message. An object, so it can repeat. */
  const [focus, setFocus] = useState<{ field: string } | null>(null);
  useEffect(() => {
    // Fields are disabled, and cannot take the focus, while a save runs.
    if (!focus || pending) return;
    // The first wrong field on the page, which need not be the first one checked.
    const find = (selector: string) => root.current?.querySelector<HTMLElement>(selector);
    const field = focus.field && (find("[aria-invalid=true]") ?? find(`[name="${focus.field}"]`));
    (field || status.current)?.focus();
  }, [focus, pending]);

  // Photographs and status changes save on their own and give the gem a newer
  // version. Edits carry over unless that version changed the same fields.
  if (!pending && !conflict && saved.revision > base.revision) {
    const overlap = (Object.keys(edits) as GemFormField[]).some(
      (field) => saved.values[field] !== base.values[field],
    );
    if (overlap) setConflict(true);
    else setBase(saved);
  }

  const isNew = saved.id === null;
  const archived = saved.publication === "archived";
  const values: GemForm = { ...base.values, ...edits };
  if (isNew) values.slug = edits.slug ?? suggestSlug(values.name, reference);
  const dirty = Object.keys(edits).length > 0 || reference !== "";
  useUnsavedWarning(dirty);

  function set<F extends GemFormField>(field: F, value: GemForm[F]) {
    const next: Partial<GemForm> = { ...edits, [field]: value };
    if (value === base.values[field]) delete next[field];
    setEdits(next);
    const shown = field.replace(/(Proof|File)$/, "Evidence");
    setRefusals(refusals.filter((problem) => problem.field !== shown));
    setMessage(null);
  }

  function save() {
    if (pending || conflict) return;
    start(async () => {
      const input = toGemInput(edits, values);
      const result = await (
        saved.id
          ? saveGem(saved.id, base.revision, input)
          : addGem({ ...input, reference, name: values.name, slug: values.slug })
      ).catch(() => null);
      startTransition(() => {
        setRefusals([]);
        if (!result) return setMessage({ error: true, text: LOST_CONNECTION });
        if (!result.ok) {
          if ("current" in result && result.current) {
            setReturned(result.current);
            setConflict(true);
            setMessage(null);
            return setFocus({ field: "" });
          }
          setRefusals(result.problems);
          setMessage({ error: true, text: result.message });
          return setFocus({ field: result.problems[0]?.field ?? "" });
        }
        setEdits({});
        if (typeof result.value === "string") {
          // This screen is kept in memory, so leave it empty for the next gem.
          setReference("");
          return router.push(`/admin/gems/${result.value}`);
        }
        setReturned(result.value);
        setBase(result.value);
        setMessage({ error: false, text: "Saved." });
      });
    });
  }

  function resolve(keepMine: boolean) {
    setBase(saved);
    if (keepMine) {
      // A field that now holds the same value is no longer an edit.
      setEdits(
        Object.fromEntries(
          Object.entries(edits).filter(
            ([field, value]) => value !== saved.values[field as GemFormField],
          ),
        ),
      );
    } else {
      setEdits({});
    }
    setConflict(false);
    setMessage({
      error: false,
      text: keepMine
        ? "Your changes are kept but not saved yet. Check them, then save."
        : "Your changes were dropped. This is the saved version.",
    });
    setFocus({ field: "" });
  }

  const refusal = (field: string) =>
    refusals.find((problem) => problem.field === field)?.message;
  const text = (field: TextFieldName, name: string = field) => ({
    name,
    label: gemFormLabels[field],
    value: values[field],
    error: refusal(name),
    onChange: (event: { target: { value: string } }) => set(field, event.target.value),
  });
  const measure = (field: TextFieldName) => ({
    ...text(field),
    inputMode: "decimal" as const,
    autoComplete: "off",
  });

  const evidence = (claim: "origin" | "treatment" | "classification") => {
    const [proof, file] = [`${claim}Proof`, `${claim}File`] as const;
    const claimed = claim in edits || (claim === "treatment" && "treatmentNote" in edits);
    const stale =
      claimed &&
      (base.values[proof] || base.values[file]) &&
      !(proof in edits) &&
      !(file in edits);
    return (
      <div className="flex flex-col gap-5 border-l-2 border-line pl-4">
        <TextArea
          {...text(proof, `${claim}Evidence`)}
          rows={2}
          marker="private"
          hint="What you checked, for example a report or an invoice."
        />
        <SelectField
          {...text(file, `${claim}File`)}
          label={`${gemFormLabels[file]} (private)`}
          options={[
            { value: "", label: "No file" },
            ...files.map(({ id, name }) => ({ value: id, label: name })),
          ]}
        />
        {stale && (
          <p className="font-semibold">
            This evidence belongs to the earlier value. Saving removes it, unless you edit it for
            the new one.
          </p>
        )}
      </div>
    );
  };

  return (
    <div ref={root} className="mt-6 flex flex-col gap-12">
      <div ref={status} tabIndex={-1} className="empty:hidden">
        {conflict ? (
          <ConflictNotice
            base={base}
            saved={saved}
            edits={edits}
            categories={categories}
            onResolve={resolve}
          />
        ) : (
          message && (
            <Notice
              tone={message.error ? "error" : "success"}
              title={message.error ? "Not saved" : message.text}
            >
              {message.error && message.text}
            </Notice>
          )
        )}
      </div>

      {saved.id && (
        <PublicationControls
          id={saved.id}
          saved={saved}
          problems={problems}
          blocked={dirty || conflict}
        />
      )}

      <fieldset disabled={archived || pending} className="contents">
        <Group title="Identity">
          <div className="grid gap-5 sm:grid-cols-2">
            {isNew ? (
              <TextField
                required
                name="reference"
                label="Reference"
                hint="Your own number for this stone, for example VG-101. It is permanent."
                value={reference}
                error={refusal("reference")}
                maxLength={40}
                autoCapitalize="characters"
                autoComplete="off"
                onChange={(event) => {
                  setReference(event.target.value);
                  setRefusals(refusals.filter(({ field }) => field !== "reference"));
                }}
              />
            ) : (
              <div>
                <p className="font-semibold">Reference</p>
                <p className="text-slate">Permanent, so that old enquiries always match.</p>
                <p className="flex min-h-11 items-center">{saved.reference}</p>
              </div>
            )}
            <SelectField
              {...text("category")}
              label={`${gemFormLabels.category} (${FOR_PUBLISHING})`}
              hint="Arrange categories on their own page."
              options={[
                { value: "", label: "No category" },
                ...categories
                  .filter(({ id, active }) => active || id === values.category)
                  .map(({ id, name, active }) => ({
                    value: id,
                    label: active ? name : `${name} (hidden)`,
                  })),
              ]}
            />
          </div>
          <TextField {...text("name")} required maxLength={120} />
          <TextField
            {...text("slug")}
            required
            hint={
              saved.publication === "published"
                ? "The last part of the listing’s address. The old address keeps working."
                : "The last part of the listing’s address: lowercase letters, numbers and hyphens."
            }
            maxLength={120}
            autoCapitalize="none"
            spellCheck={false}
          />
          <TextArea {...text("description")} rows={6} maxLength={5000} />
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={values.featured}
              onChange={(event) => set("featured", event.target.checked)}
              className="size-5 flex-none accent-navy"
            />
            Featured on the home page
          </label>
        </Group>

        <Group title="Measurements" note="Numbers only, with up to 3 decimal places.">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <TextField {...measure("carats")} />
            <TextField {...measure("lengthMm")} />
            <TextField {...measure("widthMm")} />
            <TextField {...measure("depthMm")} />
          </div>
        </Group>

        <Group title="Characteristics">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(["type", "colour", "shape", "cut", "clarity"] as const).map((field) => (
              <TextField key={field} {...text(field)} maxLength={80} />
            ))}
            <SelectField {...text("transparency")} options={options(transparencyLabels)} />
          </div>
        </Group>

        <Group
          title="Origin and treatment"
          note="Visitors see an origin, “Natural” or “Untreated” only once you record evidence. Treatments and synthetic stones are always disclosed."
        >
          <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
            <TextField {...text("origin")} maxLength={80} />
            {evidence("origin")}
            <div className="flex flex-col gap-5">
              <SelectField {...text("treatment")} options={options(treatmentLabels)} />
              <TextArea {...text("treatmentNote")} rows={2} maxLength={500} />
            </div>
            {evidence("treatment")}
            <SelectField {...text("classification")} options={options(classificationLabels)} />
            {evidence("classification")}
          </div>
        </Group>
      </fieldset>

      <Group title="Photographs" note={isNew ? undefined : "Changes to photographs are saved on their own."}>
        {isNew ? (
          <p className="text-slate">Save the draft first, then add its photographs here.</p>
        ) : (
          (photographs ?? <p className="text-slate">Photographs cannot be changed in the archive.</p>)
        )}
      </Group>

      <Group
        title="Laboratory report"
        note="Optional. Visitors see a report only when it has an approved image, a laboratory and a number."
      >
        <fieldset disabled={archived || pending} className="grid gap-5 sm:grid-cols-2">
          <TextField {...text("lab")} maxLength={80} />
          <TextField {...text("reportNumber")} maxLength={80} />
        </fieldset>
        {report}
      </Group>

      <Group
        title="Prices"
        note="Enter each price yourself. One is never worked out from the other. No commas."
      >
        <fieldset disabled={archived || pending} className="grid gap-5 sm:grid-cols-2">
          <TextField {...measure("priceUsd")} marker={FOR_PUBLISHING} placeholder="850.00" />
          <TextField {...measure("priceLkr")} marker={FOR_PUBLISHING} placeholder="265000.00" />
        </fieldset>
      </Group>

      {saved.id && (
        <>
          <Group title="Availability">
            <StockControls id={saved.id} saved={saved} blocked={dirty || conflict} />
          </Group>
          <Group
            title="Duplicate"
            note="Starts a new draft with the same details and prices. Photographs, the report and evidence are not copied, because they belong to this stone."
          >
            <DuplicateControl id={saved.id} blocked={dirty || conflict} />
          </Group>
        </>
      )}

      {!archived && (
        <div className="sticky-bar flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line bg-white py-4">
          <button
            type="button"
            aria-disabled={pending || conflict || !dirty}
            onClick={() => dirty && save()}
            className={`${buttonStyles.primary} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
          >
            {isNew ? "Save draft" : "Save changes"}
          </button>
          {dirty && !isNew && !conflict && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (!window.confirm("Undo all changes that are not saved?")) return;
                setEdits({});
                setRefusals([]);
                setMessage(null);
              }}
              className={buttonStyles.secondary}
            >
              Undo changes
            </button>
          )}
          <p role="status">
            {pending
              ? "Saving…"
              : conflict
                ? "Decide about the newer version first."
                : dirty
                  ? "Not saved yet."
                  : ""}
          </p>
        </div>
      )}
    </div>
  );
}

function Group({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      <div>
        <h2 id={id} className="text-2xl font-semibold">
          {title}
        </h2>
        {note && <p className="max-w-prose text-slate">{note}</p>}
      </div>
      {children}
    </section>
  );
}
