import { OwnerPageView, ownerPageMetadata } from "@/components/content/owner-page";

export const generateMetadata = () => ownerPageMetadata("buyingGuide");

export default function BuyingGuidePage() {
  return <OwnerPageView page="buyingGuide" />;
}
