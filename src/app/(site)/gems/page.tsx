import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { PageContent } from "@/components/content/page-content";
import { ClearedLimitsNotice, InPriceOrder } from "@/components/currency";
import { GemCard, gemGridStyles, GemGridSkeleton } from "@/components/gem/gem-card";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import {
  catalogueHref,
  GEMS_PER_PAGE,
  gemSortLabels,
  gemSorts,
  parseCatalogueQuery,
  type CatalogueQuery,
} from "@/lib/catalogue";
import { sitePages } from "@/lib/site";
import { getStandardPage, toMetadata } from "@/server/content";
import { savedCurrency } from "@/server/currency";
import {
  findRenamedCategory,
  listPublicCategories,
  listPublicGems,
  type PublicCategory,
} from "@/server/gems";

export const generateMetadata = async (): Promise<Metadata> =>
  toMetadata("gems", await getStandardPage("gems"));

export default function CataloguePage({ searchParams }: PageProps<"/gems">) {
  return (
    <div className="shell py-8 lg:py-12">
      <Breadcrumbs trail={[sitePages.home]} current={sitePages.gems.label} />
      <Suspense fallback={<div className="mt-4 min-h-15" />}>
        <Introduction />
      </Suspense>
      <div className="mt-8">
        <Suspense fallback={<GemGridSkeleton />}>
          <Results searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function Introduction() {
  const page = await getStandardPage("gems");
  return (
    <>
      <h1 className="mt-4 mb-6 text-5xl leading-none font-medium sm:text-6xl">{page.title}</h1>
      <PageContent page={page} />
    </>
  );
}

async function Results({
  searchParams,
}: Pick<PageProps<"/gems">, "searchParams">) {
  const query = parseCatalogueQuery(await searchParams);
  const { page, sort } = query;
  const currency = query.currency ?? (await savedCurrency());
  await io();
  const categories = await listPublicCategories();
  const category = categories.find(({ slug }) => slug === query.category);
  if (query.category && !category) {
    const renamed = await findRenamedCategory(query.category);
    if (renamed && renamed !== query.category) {
      permanentRedirect(catalogueHref({ ...query, category: renamed }));
    }
    return (
      <>
        <CategoryLinks query={query} categories={categories} />
        <EmptyState
          title="Nothing is listed in this category"
          action={
            <Link
              href={catalogueHref({ ...query, category: null, page: 1 })}
              className={buttonStyles.secondary}
            >
              Show all gemstones
            </Link>
          }
        >
          <p>It may have been removed or be empty at the moment.</p>
        </EmptyState>
      </>
    );
  }
  const { gems, total, pages } = await listPublicGems({
    category: category?.id,
    page,
    sort,
    currency,
  });

  if (total === 0) {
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
  if (gems.length === 0) {
    return (
      <EmptyState
        title="There is nothing on this page"
        action={
          <Link href={catalogueHref({ ...query, page: 1 })} className={buttonStyles.secondary}>
            Go to the first page
          </Link>
        }
      >
        <p>{category ? "This category" : "The catalogue"} has {pages === 1 ? "one page" : `${pages} pages`} at the moment.</p>
      </EmptyState>
    );
  }

  const first = (page - 1) * GEMS_PER_PAGE + 1;
  const cards = (
    <div className={gemGridStyles}>
      {gems.map((gem, index) => (
        <GemCard key={gem.reference} gem={gem} eager={index < 3} />
      ))}
    </div>
  );
  return (
    <div className="flex flex-col gap-8">
      <ClearedLimitsNotice />
      <CategoryLinks query={query} categories={categories} />
      {category?.description && (
        <p className="max-w-prose text-lg wrap-anywhere">{category.description}</p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-b border-line pb-3">
        <p className="text-slate">
          Showing {first} to {first + gems.length - 1} of {total}
        </p>
        <SortLinks query={query} />
      </div>
      {sort === "newest" ? cards : <InPriceOrder of={currency}>{cards}</InPriceOrder>}
      {pages > 1 && <Pagination query={query} pages={pages} />}
    </div>
  );
}

const choiceStyles =
  "inline-flex min-h-11 items-center border-b-2 border-transparent wrap-anywhere hover:border-line aria-[current]:border-gold aria-[current]:font-semibold";

function CategoryLinks({
  query,
  categories,
}: {
  query: CatalogueQuery;
  categories: PublicCategory[];
}) {
  if (categories.length === 0) return null;
  const choices = [{ slug: null, name: "All" }, ...categories];
  return (
    <nav aria-label="Categories">
      <ul className="flex flex-wrap gap-x-6">
        {choices.map(({ slug, name }) => (
          <li key={slug} className="min-w-0">
            <Link
              href={catalogueHref({ ...query, category: slug, page: 1 })}
              aria-current={slug === query.category ? "true" : undefined}
              className={choiceStyles}
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SortLinks({ query }: { query: CatalogueQuery }) {
  return (
    <nav aria-label="Sort by">
      <ul className="flex flex-wrap gap-x-6">
        {gemSorts.map((sort) => (
          <li key={sort}>
            <Link
              href={catalogueHref({ ...query, sort, page: 1 })}
              aria-current={sort === query.sort ? "true" : undefined}
              className={choiceStyles}
            >
              {gemSortLabels[sort]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Pagination({ query, pages }: { query: CatalogueQuery; pages: number }) {
  const { page } = query;
  return (
    <nav
      aria-label="Pages"
      className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6"
    >
      {page > 1 ? (
        <Link
          rel="prev"
          href={catalogueHref({ ...query, page: page - 1 })}
          className={buttonStyles.secondary}
        >
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-slate">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link
          rel="next"
          href={catalogueHref({ ...query, page: page + 1 })}
          className={buttonStyles.secondary}
        >
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
