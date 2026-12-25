import Form from "next/form";
import { useId } from "react";
import { sitePages } from "@/lib/site";
import { Icon } from "../ui/icon";

/** Opens the catalogue with ?q=. Sits on navy. */
export function SearchForm({ onSubmit }: { onSubmit?: () => void }) {
  const id = useId();
  return (
    <Form
      action={sitePages.gems.href}
      role="search"
      onSubmit={onSubmit}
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
        maxLength={100}
        placeholder="Search gemstones"
        className="min-h-11 w-full min-w-0 bg-transparent px-1 placeholder:text-white/75"
      />
      <button
        type="submit"
        aria-label="Search"
        className="flex size-11 flex-none cursor-pointer items-center justify-center hover:text-gold"
      >
        <Icon name="search" />
      </button>
    </Form>
  );
}
