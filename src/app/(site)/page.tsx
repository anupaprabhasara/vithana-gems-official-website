import Link from "next/link";
import { MessagePage } from "@/components/message-page";
import { buttonStyles } from "@/components/ui/button";
import { sitePages } from "@/lib/site";

export default function Home() {
  return (
    <MessagePage title="Gemstones from Sri Lanka">
      <p>For local and international buyers.</p>
      <Link href={sitePages.gems.href} className={buttonStyles.primary}>
        Browse gemstones
      </Link>
    </MessagePage>
  );
}
