"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ComponentProps } from "react";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

/** A link that tells visitors when it leads to the page they are on. */
export function NavLink(props: Props) {
  // The path of a dynamic route is unknown while its shell is prerendered.
  return (
    <Suspense fallback={<Link {...props} />}>
      <CurrentLink {...props} />
    </Suspense>
  );
}

function CurrentLink(props: Props) {
  const current = usePathname() === props.href;
  return <Link {...props} aria-current={current ? "page" : undefined} />;
}
