import { OwnerPageView, ownerPageMetadata } from "@/components/content/owner-page";

export const generateMetadata = () => ownerPageMetadata("authenticity");

export default function AuthenticityPage() {
  return <OwnerPageView page="authenticity" />;
}
