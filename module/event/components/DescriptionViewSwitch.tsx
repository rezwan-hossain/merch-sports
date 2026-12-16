"use client";
// module/event/components/DescriptionViewSwitch.tsx
//
// Picks the styled / unstyled event description from ?view= in the browser.
//
// Why on the client: reading searchParams on the server makes Next.js rebuild
// the whole event page for every visitor (no-store). Reading it here lets the
// page be cached as one ready-made HTML file, like the homepage — the server
// sends both versions and the browser shows one. Used inside <Suspense> whose
// fallback is the default (unstyled) view, so the cached HTML shows that.

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

type Props = {
  styled: ReactNode;
  unstyled: ReactNode;
};

export function DescriptionToggle({ isUnstyled }: { isUnstyled: boolean }) {
  return (
    <div className="flex items-center justify-end mb-4">
      <Link
        href={`?view=${isUnstyled ? "styled" : "unstyled"}`}
        className="text-sm font-medium underline underline-offset-4"
        prefetch={false}
        scroll={false}
      >
        Switch to {isUnstyled ? "styled" : "unstyled"}
      </Link>
    </div>
  );
}

export default function DescriptionViewSwitch({ styled, unstyled }: Props) {
  const isUnstyled = useSearchParams().get("view") !== "styled";

  return (
    <>
      <DescriptionToggle isUnstyled={isUnstyled} />
      <h2 className="font-display text-3xl lg:text-4xl tracking-wide mb-6">
        EVENT DETAILS
      </h2>
      {isUnstyled ? unstyled : styled}
    </>
  );
}
