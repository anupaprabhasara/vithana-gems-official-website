import { OwnerPageView, ownerPageMetadata } from "@/components/content/owner-page";

export const generateMetadata = () => ownerPageMetadata("about");

export default function AboutPage() {
  return <OwnerPageView page="about" />;
}
