// app/events/[slug]/page.tsx
import type { Metadata } from "next";
import { getEventBySlug, getPublicEventSlugs } from "@/app/actions/event";
import EventDetailPage from "@/module/event/pages/EventDetailPage";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import EventDetailSkeleton from "@/module/event/components/EventDetailSkeleton";
import JsonLd from "@/components/seo/JsonLd";
import { SITE, breadcrumbJsonLd, eventDescription, eventJsonLd } from "@/lib/seo";

type Props = {
  params: Promise<{ slug: string }>;
};

// ── Static params ────────────────────────────
// Lets Next.js cache each event page as ready-made HTML (like the homepage)
// instead of rebuilding it for every visitor. Events created after the build
// are rendered on their first visit and cached from then on. Admin edits
// still show up: getEventBySlug's cache tags (updateTag "event-<slug>")
// invalidate the cached page too.
// With Cache Components this must return at least one entry, so a placeholder
// (which renders "not found") covers "no events" or a DB error at build time.
export async function generateStaticParams() {
  try {
    const slugs = await getPublicEventSlugs();
    if (slugs.length > 0) return slugs.map((slug) => ({ slug }));
  } catch (err) {
    console.error("generateStaticParams: could not load event slugs", err);
  }
  return [{ slug: "__placeholder__" }];
}

// ── Dynamic Metadata ─────────────────────────
// The preview image comes from ./opengraph-image.tsx (Next adds it for us).
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { event } = await getEventBySlug(slug);

  if (!event) {
    return { title: "Event not found", robots: { index: false } };
  }

  const date = new Date(event.date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
  const description = `${eventDescription(event)} · ${date} · ${event.address}`.slice(0, 300);
  const path = `/events/${slug}`;

  return {
    title: event.name,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE.name,
      locale: "en_US",
      url: path,
      title: event.name,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: event.name,
      description,
    },
  };
}

// ── Page Component ───────────────────────────
export default async function Page({ params }: Props) {
  // Move data fetching into a suspended component
  return (
    <Suspense fallback={<EventDetailSkeleton />}>
      <EventPageContent paramsPromise={params} />
    </Suspense>
  );
}

// This component handles the data fetching and will be suspended
async function EventPageContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ slug: string }>;
}) {
  const { slug } = await paramsPromise;
  const { event, error } = await getEventBySlug(slug);

  if (!event || error) {
    notFound();
  }

  return (
    <>
      {/* Structured data: Google event rich results + breadcrumb trail */}
      <JsonLd
        data={[
          eventJsonLd(event),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Events", path: "/events" },
            { name: event.name, path: `/events/${event.slug}` },
          ]),
        ]}
      />
      <EventDetailPage event={event} />
    </>
  );
}
