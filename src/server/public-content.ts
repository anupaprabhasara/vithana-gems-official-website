import "server-only";
import type {
  Banner,
  Block,
  ContentValues,
  PageValues,
  Question,
  SocialNetwork,
  Testimonial,
} from "@/lib/content";
import type { PublicPhoto } from "@/lib/gem";

export type PublicPhotos = ReadonlyMap<string, PublicPhoto>;

/** False for an address that visitors cannot open. See `loadLinkCheck`. */
export type LinkCheck = (href: string) => boolean;

export type PublicBlock =
  | Exclude<Block, { type: "photo" }>
  | { type: "photo"; photo: PublicPhoto; caption: string };

export type PublicPage = {
  title: string;
  blocks: PublicBlock[];
  questions: Pick<Question, "question" | "answer">[];
  testimonials: Pick<Testimonial, "quote" | "name" | "place">[];
  seoTitle: string;
  seoDescription: string;
  shareImage: PublicPhoto | null;
};

/**
 * The only way page content leaves the server. Fields are listed one by one, so
 * a private note cannot leak. A photograph that is no longer approved, and a
 * link to a page that does not work, are left out.
 */
export function toPublicPage(
  values: PageValues,
  photos: PublicPhotos,
  works: LinkCheck,
): PublicPage {
  return {
    title: values.title,
    blocks: values.blocks.flatMap((block): PublicBlock[] => {
      if (block.type === "photo") {
        const photo = photos.get(block.photo);
        return photo ? [{ type: "photo", photo, caption: block.caption }] : [];
      }
      if (block.type === "link" && !works(block.href)) return [];
      return [block];
    }),
    questions: (values.questions ?? [])
      .filter(({ visible }) => visible)
      .map(({ question, answer }) => ({ question, answer })),
    // Publishing has checked the permissions. They are checked again here.
    testimonials: (values.testimonials ?? [])
      .filter(({ visible, mayQuote }) => visible && mayQuote)
      .map(({ quote, name, place, mayName }) => ({
        quote,
        name: mayName ? name : "",
        place: mayName ? place : "",
      })),
    seoTitle: values.seoTitle,
    seoDescription: values.seoDescription,
    shareImage: photos.get(values.shareImage) ?? null,
  };
}

export type PublicBanner = Pick<Banner, "heading" | "text"> & {
  photo: PublicPhoto | null;
  link: { label: string; href: string } | null;
};

export function toPublicBanners(
  { banners }: ContentValues["banners"],
  photos: PublicPhotos,
  works: LinkCheck,
): PublicBanner[] {
  return banners
    .filter(({ visible }) => visible)
    .map(({ heading, text, photo, linkLabel, href }) => ({
      heading,
      text,
      photo: photos.get(photo) ?? null,
      link: href && works(href) ? { label: linkLabel, href } : null,
    }));
}

export type PublicBrand = Omit<ContentValues["brand"], "social"> & {
  social: { network: SocialNetwork; url: string }[];
};

export function toPublicBrand(values: ContentValues["brand"]): PublicBrand {
  const { tagline, email, phone, whatsapp, address, hours, smallPrint, social } = values;
  return {
    tagline,
    email,
    phone,
    whatsapp,
    address,
    hours,
    smallPrint,
    social: social
      .filter(({ verified }) => verified)
      .map(({ network, url }) => ({ network, url })),
  };
}
