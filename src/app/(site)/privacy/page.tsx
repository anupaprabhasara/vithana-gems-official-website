import { OwnerPageView, ownerPageMetadata } from "@/components/content/owner-page";

export const generateMetadata = () => ownerPageMetadata("privacy");

export default function PrivacyPage() {
  return <OwnerPageView page="privacy" />;
}
