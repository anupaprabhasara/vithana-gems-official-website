"use client";

import { useRef, useState } from "react";
import {
  createCategory,
  deleteCategory,
  orderCategories,
  updateCategory,
  type CategoryInput,
} from "@/app/admin/(signed-in)/categories/actions";
import { suggestSlug } from "@/lib/gem-form";
import type { CategoryView } from "@/server/admin/categories";
import { buttonStyles } from "../ui/button";
import { TextArea, TextField } from "../ui/form";
import { useTask } from "./media/use-task";
import { useUnsavedWarning } from "./use-unsaved-warning";

export function CategoryManager({ categories }: { categories: CategoryView[] }) {
  const { pending, error, run } = useTask();
  const status = useRef<HTMLParagraphElement>(null);
  const [message, setMessage] = useState("");
  /** The form or row may be gone, so the message takes the focus. */
  const announce = (text: string) => {
    setMessage(text);
    status.current?.focus();
  };

  function move(from: number, to: number) {
    if (pending || to < 0 || to >= categories.length) return;
    const ids = categories.map(({ id }) => id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    const { name } = categories[from];
    run(
      () => orderCategories(ids),
      () => setMessage(`${name} is now number ${to + 1} of ${ids.length}.`),
    );
  }

  return (
    <>
      <p ref={status} role="status" tabIndex={-1} className="mt-6 min-h-6 font-semibold">
        {message}
      </p>
      {error && (
        <p role="alert" className="font-semibold text-danger">
          {error}
        </p>
      )}
      {categories.length === 0 ? (
        <p className="mt-3 text-slate">There are no categories yet. Add the first one below.</p>
      ) : (
        <ol aria-label="Categories in display order" className="mt-3 border-t border-line">
          {categories.map((category, index) => (
            <li key={category.id} className="border-b border-line py-4">
              <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
                <div className="min-w-0">
                  <h2 className="text-2xl font-semibold wrap-anywhere">{category.name}</h2>
                  <p className="text-slate">
                    {category.gems === 1 ? "1 gem" : `${category.gems} gems`}
                    {!category.active && ", hidden from visitors"}
                    {category.otherProducts && ", other products"}
                  </p>
                </div>
                <div className="flex gap-2">
                  {([["Up", index - 1], ["Down", index + 1]] as const).map(([label, to]) => (
                    <button
                      key={label}
                      type="button"
                      // Stays focusable at the ends, so keyboard users keep their place.
                      aria-disabled={pending || to < 0 || to >= categories.length}
                      onClick={() => move(index, to)}
                      className={`${buttonStyles.secondary} px-4 aria-disabled:opacity-60`}
                    >
                      {label}
                      <span className="sr-only">: move {category.name}</span>
                    </button>
                  ))}
                </div>
              </div>
              <details>
                <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">
                  Edit<span className="sr-only"> {category.name}</span>
                </summary>
                <CategoryForm
                  key={category.revision}
                  category={category}
                  onDone={announce}
                />
              </details>
            </li>
          ))}
        </ol>
      )}
      <section aria-labelledby="add-category" className="mt-12">
        <h2 id="add-category" className="mb-4 text-2xl font-semibold">
          Add a category
        </h2>
        <CategoryForm onDone={announce} />
      </section>
    </>
  );
}

const blank: CategoryInput = { name: "", slug: "", description: "", active: true, otherProducts: false };

function CategoryForm({
  category,
  onDone,
}: {
  category?: CategoryView;
  onDone: (message: string) => void;
}) {
  const { pending, error, problem, run } = useTask();
  const [edits, setEdits] = useState<Partial<CategoryInput>>({});
  const start = category
    ? {
        name: category.name,
        slug: category.slug,
        description: category.description,
        active: category.active,
        otherProducts: category.otherProducts,
      }
    : blank;
  const values: CategoryInput = { ...start, ...edits };
  // A saved address changes only on purpose.
  if (!category) values.slug = edits.slug ?? suggestSlug(values.name, "");
  const dirty = (Object.keys(edits) as (keyof CategoryInput)[]).some(
    (field) => edits[field] !== start[field],
  );
  useUnsavedWarning(dirty);
  const set = (change: Partial<CategoryInput>) => setEdits({ ...edits, ...change });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        run(
          () =>
            category
              ? updateCategory(category.id, category.revision, values)
              : createCategory(values),
          () => {
            setEdits({});
            onDone(category ? `${values.name} was saved.` : `${values.name} was added.`);
          },
        );
      }}
      className="flex max-w-2xl flex-col gap-5 pb-2"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          required
          label="Name"
          value={values.name}
          error={problem("name")}
          maxLength={80}
          onChange={(event) => set({ name: event.target.value })}
        />
        <TextField
          required
          label="Web address"
          value={values.slug}
          error={problem("slug")}
          maxLength={120}
          autoCapitalize="none"
          spellCheck={false}
          onChange={(event) => set({ slug: event.target.value })}
        />
      </div>
      <TextArea
        label="Description"
        value={values.description}
        error={problem("description")}
        maxLength={1000}
        onChange={(event) => set({ description: event.target.value })}
      />
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={values.active}
          onChange={(event) => set({ active: event.target.checked })}
          className="size-5 flex-none accent-navy"
        />
        Active: can hold published listings
      </label>
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={values.otherProducts}
          onChange={(event) => set({ otherProducts: event.target.checked })}
          className="size-5 flex-none accent-navy"
        />
        Holds other products, not single cut and polished gems (see Product range in Settings)
      </label>
      {error && (
        <p role="alert" className="font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={buttonStyles.primary}>
          {category ? "Save category" : "Add category"}
        </button>
        {category &&
          (category.gems > 0 ? (
            <p className="text-slate">It cannot be deleted while gems use it.</p>
          ) : (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (!window.confirm(`Delete the category ${category.name}?`)) return;
                run(
                  () => deleteCategory(category.id, category.revision),
                  () => onDone(`${category.name} was deleted.`),
                );
              }}
              className={buttonStyles.secondary}
            >
              Delete category
            </button>
          ))}
      </div>
    </form>
  );
}
