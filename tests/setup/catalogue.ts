import { parseCatalogueQuery, type Cursor, type GemSort } from "@/lib/catalogue";
import type { Currency } from "@/lib/money";
import { defaultStoreSettings } from "@/lib/settings";
import { updateGem } from "@/server/admin/gems";
import { searchCatalogue } from "@/server/catalogue";
import { Gem } from "@/server/models/gem";
import { StoreSettingsModel } from "@/server/models/store-settings";

/** Asks for a page of the catalogue as an address would. */
export const search = (
  params: Record<string, string | string[]> = {},
  currency: Currency = "USD",
  cursor: Cursor | null = null,
  category?: string,
) => searchCatalogue({ ...parseCatalogueQuery(params), cursor }, { currency, category });
/** Follows the links to the last page. */
export async function pages(params: Record<string, string>, currency: Currency = "USD") {
  const found = [await search(params, currency)];
  while (found.at(-1)!.next) found.push(await search(params, currency, found.at(-1)!.next));
  return found;
}
export const everything = async (sort: GemSort, currency: Currency) =>
  (await pages({ sort }, currency)).flatMap(({ gems }) => gems);
export const references = ({ gems }: { gems: { reference: string }[] }) =>
  gems.map(({ reference }) => reference);
export const edit = async (reference: string, input: unknown) => {
  const gem = (await Gem.findOne({ reference }).lean())!;
  return updateGem(String(gem._id), gem.revision, input);
};
export const hideSoldPrices = () =>
  StoreSettingsModel.create({
    _id: "store",
    ...defaultStoreSettings,
    soldPriceDisplay: "hide",
  });
