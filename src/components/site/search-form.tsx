"use client";

import Form from "next/form";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useId } from "react";
import { useFormStatus } from "react-dom";
import { MAX_SEARCH } from "@/lib/catalogue";
import { sitePages } from "@/lib/site";
import { Icon } from "../ui/icon";

/** Opens the catalogue with ?q=. Sits on navy. */
export function SearchForm() {
  return (
    // The words in the address are known only once a page is requested.
    <Suspense fallback={<SearchBox words="" />}>
      <CurrentSearch />
    </Suspense>
  );
}

/** Shows the search in force, also after Back or in a shared address. */
function CurrentSearch() {
  const words = useSearchParams().get("q") ?? "";
  const shown = usePathname() === sitePages.gems.href ? words.slice(0, MAX_SEARCH) : "";
  return <SearchBox key={shown} words={shown} />;
}

function SearchBox({ words }: { words: string }) {
  const id = useId();
  return (
    <Form
      action={sitePages.gems.href}
      role="search"
      className="flex w-full items-center border-b border-white/60"
    >
      <label htmlFor={id} className="sr-only">
        Search gemstones
      </label>
      <input
        id={id}
        name="q"
        type="search"
        required
        maxLength={MAX_SEARCH}
        defaultValue={words}
        placeholder="Search by name or ID"
        className="min-h-11 w-full min-w-0 bg-transparent px-1 placeholder:text-white/75"
      />
      <SearchButton />
    </Form>
  );
}

function SearchButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      aria-label="Search"
      aria-busy={pending}
      className="flex size-11 flex-none cursor-pointer items-center justify-center hover:text-gold aria-busy:text-gold aria-busy:opacity-60"
    >
      <Icon name="search" />
    </button>
  );
}
