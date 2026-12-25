import { OwnerPageView, ownerPageMetadata } from "@/components/content/owner-page";

export const generateMetadata = () => ownerPageMetadata("shippingReturns");

export default function ShippingReturnsPage() {
  return <OwnerPageView page="shippingReturns" />;
}
