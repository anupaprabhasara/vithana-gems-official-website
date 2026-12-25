import { OwnerPageView, ownerPageMetadata } from "@/components/content/owner-page";

export const generateMetadata = () => ownerPageMetadata("faq");

export default function FaqPage() {
  return <OwnerPageView page="faq" />;
}
