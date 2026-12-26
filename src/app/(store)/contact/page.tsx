import type { Metadata } from "next";
import { BUSINESS, GENERAL_ENQUIRY, HOURS_CONFIRMED, HOURS_DISPLAY, LARGE_ORDER_ENQUIRY, TEL_HREF, mapLinks, whatsappLink } from "@/content/business";
import { pageMetadata } from "@/lib/seo";
import { PICKUP_RULES } from "@/modules/pickups/pickup.rules";
import { PageHeader } from "@/components/ui/page-header";
import { Container } from "@/components/ui/container";
import { OpenStatusBadge } from "@/components/business/open-status-badge";
import { WhatsAppIcon } from "@/components/business/whatsapp-icon";
import { btn } from "@/components/shack/button";

export const metadata: Metadata = pageMetadata({
  title: "Find Us in Park View City, Lahore",
  description: `The Shack is at ${BUSINESS.address}, ${BUSINESS.city}. Directions, opening hours, phone and WhatsApp for burgers, pizza and shawarma.`,
  path: "/contact",
});

export default function ContactPage() {
  const map = mapLinks();
  return (
    <>
      <PageHeader title="Find us" description={`${BUSINESS.address}, ${BUSINESS.city}. ${BUSINESS.locationNote}.`} />
      <Container className="grid gap-12 py-14 sm:py-20 lg:grid-cols-[1fr_1.5fr]">
        <div className="grid content-start gap-10 text-lg">
          <section>
            <h2 className="text-2xl font-extrabold text-silver-50">Opening hours</h2>
            {HOURS_DISPLAY.map((h) => (
              <p key={h.days} className="mt-2">
                {h.days}, {h.hours}
              </p>
            ))}
            {HOURS_CONFIRMED ? null : <p className="mt-1 text-base">Hours can change, so call ahead if you&apos;re coming late.</p>}
            <OpenStatusBadge className="mt-4" />
          </section>
          <section>
            <h2 className="text-2xl font-extrabold text-silver-50">Talk to us</h2>
            <div className="mt-4 flex flex-wrap gap-4">
              <a href={TEL_HREF} className={btn("hot", "h-12 px-5")}>
                Call {BUSINESS.phone}
              </a>
              <a href={whatsappLink(GENERAL_ENQUIRY)} target="_blank" rel="noopener noreferrer" className={btn("whatsapp", "h-12 px-5")}>
                <WhatsAppIcon className="size-5" />
                WhatsApp
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
          </section>
          <section>
            <h2 className="text-2xl font-extrabold text-silver-50">Big order?</h2>
            <p className="mt-2 max-w-[42ch]">
              The order page takes up to {PICKUP_RULES.maxItems} items. For more,{" "}
              <a href={whatsappLink(LARGE_ORDER_ENQUIRY)} target="_blank" rel="noopener noreferrer" className="font-semibold text-silver-50 underline underline-offset-4">
                ask us on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
              </a>
              .
            </p>
          </section>
        </div>
        <div>
          <div className="map-frame overflow-hidden rounded-[2.5rem]">
            <iframe title="Map showing The Shack in Park View City, Lahore" src={map.embed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="block h-[26rem] w-full sm:h-[32rem]" />
          </div>
          <a href={map.directions} target="_blank" rel="noopener noreferrer" className={btn("hot", "mt-6 h-12 px-6")}>
            Get directions
            <span className="sr-only"> (opens Google Maps in a new tab)</span>
          </a>
        </div>
      </Container>
    </>
  );
}
