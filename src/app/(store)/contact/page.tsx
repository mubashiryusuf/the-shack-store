import type { Metadata } from "next";
import { GENERAL_ENQUIRY, LARGE_ORDER_ENQUIRY, whatsappLink } from "@/content/business";
import { pageMetadata } from "@/lib/seo";
import { PICKUP_RULES } from "@/modules/pickups/pickup.rules";
import { PageHeader } from "@/components/ui/page-header";
import { Container } from "@/components/ui/container";
import { OpenStatusBadge } from "@/components/business/open-status-badge";
import { WhatsAppIcon } from "@/components/business/whatsapp-icon";
import { btn } from "@/components/shack/button";
import { loadStoreInfo } from "../_lib/queries";

export async function generateMetadata(): Promise<Metadata> {
  const { address } = await loadStoreInfo();
  return pageMetadata({
    title: "Find Us in Park View City, Lahore",
    description: `The Shack is at ${address}. Directions, opening hours, phone and WhatsApp for burgers, pizza and shawarma.`,
    path: "/contact",
  });
}

export default async function ContactPage() {
  const info = await loadStoreInfo();
  return (
    <>
      <PageHeader title="Find us" description={`${info.address}.${info.locationNote ? ` ${info.locationNote}.` : ""}`} />
      <Container className="grid gap-12 py-14 sm:py-20 lg:grid-cols-[1fr_1.5fr]">
        <div className="grid content-start gap-10 text-lg">
          <section>
            <h2 className="text-2xl font-extrabold text-silver-50">Opening hours</h2>
            {info.hoursText.map((h) => (
              <p key={h.days} className="mt-2">
                {h.days}, {h.hours}
              </p>
            ))}
            {info.hoursConfirmed ? null : <p className="mt-1 text-base">Hours can change, so call ahead if you&apos;re coming late.</p>}
            <OpenStatusBadge className="mt-4" />
          </section>
          <section>
            <h2 className="text-2xl font-extrabold text-silver-50">Talk to us</h2>
            <div className="mt-4 flex flex-wrap gap-4">
              <a href={info.telHref} className={btn("hot", "h-12 px-5")}>
                Call {info.phone}
              </a>
              <a href={whatsappLink(info, GENERAL_ENQUIRY)} target="_blank" rel="noopener noreferrer" className={btn("whatsapp", "h-12 px-5")}>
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
              <a href={whatsappLink(info, LARGE_ORDER_ENQUIRY)} target="_blank" rel="noopener noreferrer" className="font-semibold text-silver-50 underline underline-offset-4">
                ask us on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
              </a>
              .
            </p>
          </section>
        </div>
        <div>
          <div className="map-frame overflow-hidden rounded-[2.5rem]">
            <iframe title="Map showing where The Shack is" src={info.mapEmbed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="block h-[26rem] w-full sm:h-[32rem]" />
          </div>
          <a href={info.directions} target="_blank" rel="noopener noreferrer" className={btn("hot", "mt-6 h-12 px-6")}>
            Get directions
            <span className="sr-only"> (opens Google Maps in a new tab)</span>
          </a>
        </div>
      </Container>
    </>
  );
}
