import type { Metadata } from "next";
import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { StatusLabel } from "@/components/gem/status-label";
import { buttonStyles, textLinkStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { SelectField, TextField } from "@/components/ui/form";
import {
  publicationLabels,
  publicationStates,
  stockLabels,
  stockStates,
} from "@/lib/gem";
import { objectIdSchema } from "@/lib/gem-input";
import { formatMoney, type Currency } from "@/lib/money";
import { requireAdminPage } from "@/server/admin/access";
import { listCategories } from "@/server/admin/categories";
import { listGems, type GemListQuery, type GemRow } from "@/server/admin/gem-views";

export const metadata: Metadata = { title: "Gems" };
export const instant = false;

/** Anything unexpected in the address falls back to showing everything. */
function readQuery(query: Record<string, string | string[] | undefined>): GemListQuery {
  const text = (key: string) => (typeof query[key] === "string" ? query[key].trim() : "");
  return {
    search: text("q").slice(0, 80),
    publication: publicationStates.find((state) => state === text("listing")) ?? "current",
    stock: stockStates.find((state) => state === text("stock")) ?? "any",
    category: objectIdSchema.safeParse(text("category")).data ?? null,
    page: Math.min(Math.max(Math.trunc(Number(text("page"))) || 1, 1), 10_000),
  };
}

function address(query: GemListQuery, page: number) {
  const parts = new URLSearchParams();
  if (query.search) parts.set("q", query.search);
  if (query.publication !== "current") parts.set("listing", query.publication);
  if (query.stock !== "any") parts.set("stock", query.stock);
  if (query.category) parts.set("category", query.category);
  if (page > 1) parts.set("page", String(page));
  return `/admin/gems${parts.size ? `?${parts}` : ""}`;
}

export default async function GemsPage({ searchParams }: PageProps<"/admin/gems">) {
  await requireAdminPage();
  const query = readQuery(await searchParams);
  const [{ gems, total, pages }, categories] = await Promise.all([
    listGems(query),
    listCategories(),
  ]);
  const filtered = address(query, 1) !== "/admin/gems";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-medium sm:text-5xl">Gems</h1>
        <Link href="/admin/gems/new" className={buttonStyles.primary}>
          Add a gem
        </Link>
      </div>
      <Form
        // The fields start again from the address after every navigation.
        key={address(query, 1)}
        action="/admin/gems"
        role="search"
        aria-label="Gems"
        className="mt-8 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]"
      >
        <TextField
          marker=""
          type="search"
          name="q"
          label="Search"
          placeholder="Reference, name, type or colour"
          defaultValue={query.search}
          maxLength={80}
        />
        <SelectField
          name="listing"
          label="Listing"
          defaultValue={query.publication}
          options={[
            { value: "current", label: "All but archived" },
            ...publicationStates.map((value) => ({ value, label: publicationLabels[value] })),
          ]}
        />
        <SelectField
          name="stock"
          label="Availability"
          defaultValue={query.stock}
          options={[
            { value: "any", label: "Any" },
            ...stockStates.map((value) => ({ value, label: stockLabels[value] })),
          ]}
        />
        <SelectField
          name="category"
          label="Category"
          defaultValue={query.category ?? ""}
          options={[
            { value: "", label: "Any" },
            ...categories.map(({ id, name }) => ({ value: id, label: name })),
          ]}
        />
        <button type="submit" className={buttonStyles.secondary}>
          Show
        </button>
      </Form>

      <p className="mt-8 flex flex-wrap gap-x-6">
        <span>{total === 1 ? "1 gem" : `${total} gems`}</span>
        {filtered && (
          <Link href="/admin/gems" className={textLinkStyles}>
            Clear search and filters
          </Link>
        )}
      </p>
      {gems.length === 0 ? (
        <div className="mt-4">
          <EmptyState title={filtered ? "No matching gems" : "No gems yet"}>
            <p>
              {filtered
                ? "Try another search, or choose “Archived” to look in the archive."
                : "Add the first one. It stays a private draft until you publish it."}
            </p>
          </EmptyState>
        </div>
      ) : (
        <ul aria-label="Gems" className="mt-4 border-t border-line">
          {gems.map((gem) => (
            <Row key={gem.id} gem={gem} />
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-8 flex items-center gap-6">
          {query.page > 1 && (
            <Link href={address(query, query.page - 1)} className={textLinkStyles}>
              Previous
            </Link>
          )}
          <span>
            Page {query.page} of {pages}
          </span>
          {query.page < pages && (
            <Link href={address(query, query.page + 1)} className={textLinkStyles}>
              Next
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

function Row({ gem }: { gem: GemRow }) {
  const price = (minor: number | null, currency: Currency) =>
    minor === null ? `No ${currency} price` : formatMoney(minor, currency);
  return (
    <li className="relative flex gap-4 border-b border-line py-4 hover:bg-mist">
      <div className="relative size-20 flex-none bg-mist">
        {gem.cover && (
          <Image
            unoptimized
            fill
            src={`/api/admin/media/${gem.cover}/file?view=thumb`}
            alt=""
            className="object-contain"
          />
        )}
      </div>
      <div className="grid min-w-0 flex-1 gap-x-6 gap-y-1 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="min-w-0">
          <p className="text-slate">{gem.reference}</p>
          <Link
            href={`/admin/gems/${gem.id}`}
            className="font-semibold wrap-anywhere decoration-gold decoration-2 underline-offset-4 hover:underline after:absolute after:inset-0"
          >
            {gem.name}
          </Link>
          <p className="text-slate">{gem.category ?? "No category"}</p>
        </div>
        <div>
          <p>{publicationLabels[gem.publication]}</p>
          <StatusLabel stock={gem.stock} />
        </div>
        <div className="tabular-nums sm:text-right">
          <p>{price(gem.priceUsdMinor, "USD")}</p>
          <p>{price(gem.priceLkrMinor, "LKR")}</p>
        </div>
      </div>
    </li>
  );
}
