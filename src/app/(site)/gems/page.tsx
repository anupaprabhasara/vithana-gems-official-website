import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { cache, Suspense } from "react";
import { FilterPanel } from "@/components/catalogue/filter-panel";
import { SortMenu } from "@/components/catalogue/sort-menu";
import { PageContent } from "@/components/content/page-content";
import { ClearedLimitsNotice, InPriceOrder } from "@/components/currency";
import { GemCard, GemGridSkeleton } from "@/components/gem/gem-card";
import { CountView } from "@/components/measure";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { ActiveFilters } from "@/components/ui/filters";
import { LinkPending } from "@/components/ui/link-pending";
import {
  appliedFilters,
  catalogueHref,
  dependsOnCurrency,
  GEMS_PER_PAGE,
  categoryHref,
  gemSortLabels,
  gemSorts,
  isListable,
  parseCatalogueQuery,
  withoutFilter,
  withoutFilters,
  type AppliedFilter,
  type CatalogueQuery,
  type FilterKey,
} from "@/lib/catalogue";
import { pageMetadata, shorten, unlisted } from "@/lib/seo";
import { absoluteUrl, sitePages } from "@/lib/site";
import { searchCatalogue } from "@/server/catalogue";
import { getStandardPage, toMetadata } from "@/server/content";
import { savedCurrency } from "@/server/currency";
import {
  findRenamedCategory,
  listPublicCategories,
  type PublicCategory,
} from "@/server/gems";

/** One lookup for the page and its metadata. */
const publicCategories = cache(async () => {
  await io();
  return listPublicCategories();
});

export async function generateMetadata({ searchParams }: PageProps<"/gems">): Promise<Metadata> {
  const query = parseCatalogueQuery(await searchParams);
  const page = await getStandardPage("gems");
  const whole = toMetadata("gems", page);
  // No canonical link beside "noindex": together they contradict each other.
  const hidden = { ...whole, alternates: {}, robots: unlisted };
  if (!isListable(query)) return hidden;
  if (!query.category) return whole;
  try {
    const category = (await publicCategories()).find(({ slug }) => slug === query.category);
    if (category) {
      return pageMetadata({
        href: categoryHref(category.slug),
        title: category.name,
        description: shorten(category.description || `${category.name} at Vithana Gems.`),
        image: page.shareImage,
      });
    }
    const renamed = await findRenamedCategory(query.category);
    // The page itself leads on to the new address.
    if (renamed) return { ...whole, alternates: { canonical: absoluteUrl(categoryHref(renamed)) } };
  } catch (error) {
    console.error("A category could not be read for its metadata.", error);
  }
  return hidden;
}

export default function CataloguePage({ searchParams }: PageProps<"/gems">) {
  return (
    <div className="shell py-8 lg:py-12">
      {/* As high as the trail and the title. */}
      <Suspense fallback={<div className="min-h-33 sm:min-h-36" />}>
        <Introduction searchParams={searchParams} />
      </Suspense>
      <div className="mt-8">
        <Suspense fallback={<LoadingResults />}>
          <Results searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

/** A category is a page of its own, so it carries its own name. */
async function Introduction({ searchParams }: Pick<PageProps<"/gems">, "searchParams">) {
  const query = parseCatalogueQuery(await searchParams);
  const [page, categories] = await Promise.all([
    getStandardPage("gems"),
    query.category ? publicCategories() : [],
  ]);
  const category = categories.find(({ slug }) => slug === query.category);
  return (
    <>
      <Breadcrumbs
        trail={category ? [sitePages.home, sitePages.gems] : [sitePages.home]}
        current={category?.name ?? sitePages.gems.label}
      />
      <h1 className="mt-4 mb-6 text-5xl leading-none font-medium wrap-anywhere sm:text-6xl">
        {category?.name ?? page.title}
      </h1>
      {!category && <PageContent page={page} />}
    </>
  );
}

/** Room for the filters beside two or three stones. */
const layout = "grid grid-cols-[minmax(0,1fr)] items-start gap-x-10 gap-y-6 lg:grid-cols-[16rem_minmax(0,1fr)]";
const photoSizes = "(min-width: 80rem) 18rem, (min-width: 64rem) 28rem, (min-width: 30rem) calc(50vw - 2rem), calc(100vw - 2.5rem)";
const gridStyles =
  "grid grid-cols-1 gap-x-6 gap-y-10 min-[30rem]:grid-cols-2 xl:grid-cols-3 xl:gap-x-8";

function LoadingResults() {
  return (
    // As high as the screen, so that the footer does not come into view and leave again.
    <div className="min-h-dvh">
      {/* The places of the categories, the orders and the line above the stones. */}
      <div className="mb-6 h-11" />
      <div className={layout}>
        <div className="h-11" />
        <div>
          <div className="mb-6 hidden h-13 lg:block" />
          <div className="mb-6 h-11" />
          <GemGridSkeleton className={gridStyles} />
        </div>
      </div>
    </div>
  );
}

async function Results({
  searchParams,
}: Pick<PageProps<"/gems">, "searchParams">) {
  const query = parseCatalogueQuery(await searchParams);
  const currency = query.currency ?? (await savedCurrency());
  const href = (next: CatalogueQuery) => catalogueHref(next, currency);
  const categories = await publicCategories();
  const category = categories.find(({ slug }) => slug === query.category);
  const categoryLinks = <CategoryLinks {...{ query, categories, href }} />;
  if (query.category && !category) {
    const renamed = await findRenamedCategory(query.category);
    if (renamed && renamed !== query.category) {
      permanentRedirect(href({ ...query, category: renamed }));
    }
    return (
      <>
        {categoryLinks}
        <EmptyState
          title="Nothing is listed in this category"
          action={
            <Link href={href(withoutFilter(query, "category"))} className={buttonStyles.secondary}>
              Show all gemstones
            </Link>
          }
        >
          <p>It may have been removed or be empty at the moment.</p>
        </EmptyState>
      </>
    );
  }
  if (categories.length === 0) {
    return (
      <EmptyState
        title="No gemstones are listed at the moment"
        action={
          <Link href={sitePages.home.href} className={buttonStyles.secondary}>
            Return to the home page
          </Link>
        }
      >
        <p>Please look again later.</p>
      </EmptyState>
    );
  }

  const result = await searchCatalogue(query, { currency, category: category?.id });
  const { gems, total, first, facets } = result;
  const filters = appliedFilters(query, facets, currency);
  const cards = (
    <div className="flex flex-col gap-8">
      {total === 0 ? (
        <NothingFound {...{ query, filters, href }} removals={result.removals} />
      ) : gems.length === 0 ? (
        <EmptyState
          title="There is nothing on this page"
          action={
            <Link href={href({ ...query, cursor: null })} className={buttonStyles.secondary}>
              Go to the first page
            </Link>
          }
        >
          <p>The list has changed since this address was made.</p>
        </EmptyState>
      ) : (
        <>
          <div className={gridStyles}>
            {/* Only one photograph goes first. A phone shows one, and more would slow it down. */}
            {gems.map((gem, index) => (
              <GemCard key={gem.reference} gem={gem} eager={index === 0} sizes={photoSizes} />
            ))}
          </div>
          <Pagination
            // The first page has one address, however it is reached.
            previous={
              result.previous &&
              href({ ...query, cursor: first > GEMS_PER_PAGE + 1 ? result.previous : null })
            }
            next={result.next && href({ ...query, cursor: result.next })}
          />
        </>
      )}
    </div>
  );
  return (
    <div className="flex flex-col gap-6">
      {category && <CountView category={category.slug} />}
      <ClearedLimitsNotice />
      {categoryLinks}
      {category?.description && (
        <p className="max-w-prose text-lg wrap-anywhere">{category.description}</p>
      )}
      <div className={layout}>
        <FilterPanel
          query={query}
          facets={facets}
          applied={filters.length}
          beside={
            <SortMenu current={gemSortLabels[query.sort]}>
              <SortLinks query={query} href={href} className="flex flex-col" linkClassName="px-4" />
            </SortMenu>
          }
        />
        <div className="flex min-w-0 flex-col gap-6">
          <nav aria-label="Sort by" className="hidden border-b border-line pb-2 lg:block">
            <SortLinks query={query} href={href} className="flex flex-wrap gap-x-6" />
          </nav>
          {/* One line, so that the first filter does not push the stones down. */}
          <div className="flex min-h-11 flex-wrap items-center gap-x-6 gap-y-2">
            <p role="status" className="text-slate">
              {total === 0
                ? "No gemstones found"
                : gems.length === 0
                  ? `${total} ${total === 1 ? "gemstone" : "gemstones"}`
                  : `Showing ${first} to ${first + gems.length - 1} of ${total}`}
            </p>
            <ActiveFilters
              filters={filters.map(({ label, without }) => ({ label, href: href(without) }))}
              clearHref={href(withoutFilters(query))}
            />
          </div>
          {dependsOnCurrency(query) ? <InPriceOrder of={currency}>{cards}</InPriceOrder> : cards}
        </div>
      </div>
    </div>
  );
}

type Href = (query: CatalogueQuery) => string;

/** Offers the one step back that finds the most. */
function NothingFound({
  query,
  filters,
  removals,
  href,
}: {
  query: CatalogueQuery;
  filters: AppliedFilter[];
  removals: { key: FilterKey; count: number }[];
  href: Href;
}) {
  const [best] = removals;
  const names = filters.filter(({ key }) => key === best?.key).map(({ label }) => label);
  return (
    <EmptyState
      title="No gemstones match"
      action={
        <div className="flex flex-wrap gap-3">
          {best && (
            <Link href={href(withoutFilter(query, best.key))} className={`${buttonStyles.primary} max-w-full wrap-anywhere`}>
              {best.key === "category" ? "Search every category" : `Remove \u201c${names.join(", ")}\u201d`} ({best.count})
            </Link>
          )}
          <Link href={sitePages.gems.href} className={buttonStyles.secondary}>
            Show all gemstones
          </Link>
        </div>
      }
    >
      <p>
        {best
          ? "No stone has all of this at once. Removing one choice brings some back."
          : "Try fewer filters or other words."}
      </p>
    </EmptyState>
  );
}

const choiceStyles =
  "inline-flex min-h-11 min-w-11 items-center border-b-2 border-transparent wrap-anywhere hover:border-line aria-[current]:border-gold aria-[current]:font-semibold has-data-pending:border-gold has-data-pending:opacity-60";

function CategoryLinks({
  query,
  categories,
  href,
}: {
  query: CatalogueQuery;
  categories: PublicCategory[];
  href: Href;
}) {
  if (categories.length === 0) return null;
  const choices = [{ slug: null, name: "All" }, ...categories];
  return (
    <nav aria-label="Categories">
      <ul className="flex flex-wrap gap-x-6">
        {choices.map(({ slug, name }) => (
          <li key={slug} className="min-w-0">
            <Link
              href={href({ ...query, category: slug, cursor: null })}
              aria-current={slug === query.category ? "true" : undefined}
              className={choiceStyles}
            >
              {name}
              <LinkPending />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SortLinks({
  query,
  href,
  className,
  linkClassName = "",
}: {
  query: CatalogueQuery;
  href: Href;
  className: string;
  linkClassName?: string;
}) {
  return (
    <ul className={className}>
      {gemSorts
        .filter((sort) => sort !== "relevance" || query.q)
        .map((sort) => (
          <li key={sort}>
            <Link
              href={href({ ...query, sort, cursor: null })}
              aria-current={sort === query.sort ? "true" : undefined}
              className={`${choiceStyles} ${linkClassName}`}
            >
              {gemSortLabels[sort]}
              <LinkPending />
            </Link>
          </li>
        ))}
    </ul>
  );
}

const pageLinkStyles = `${buttonStyles.secondary} has-data-pending:opacity-60`;

function Pagination({ previous, next }: { previous: string | null; next: string | null }) {
  if (!previous && !next) return null;
  return (
    <nav
      aria-label="Pages"
      className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6"
    >
      {previous && (
        <Link rel="prev" href={previous} className={pageLinkStyles}>
          Previous
          <LinkPending />
        </Link>
      )}
      {next && (
        <Link rel="next" href={next} className={`${pageLinkStyles} ml-auto`}>
          Next
          <LinkPending />
        </Link>
      )}
    </nav>
  );
}
