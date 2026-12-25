import { OwnerPageView, ownerPageMetadata } from "@/components/content/owner-page";

export const generateMetadata = () => ownerPageMetadata("terms");

export default function TermsPage() {
  return <OwnerPageView page="terms" />;
}
