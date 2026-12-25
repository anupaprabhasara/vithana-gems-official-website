import { OwnerPageView, ownerPageMetadata } from "@/components/content/owner-page";

export const generateMetadata = () => ownerPageMetadata("testimonials");

export default function TestimonialsPage() {
  return <OwnerPageView page="testimonials" />;
}
