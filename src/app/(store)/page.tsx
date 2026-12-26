import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { BUSINESS, FREE_DELIVERY, GOOGLE_RATING, HOURS_CONFIRMED, HOURS_DISPLAY, TEL_HREF, WEBSITE_ORDERS, mapLinks } from "@/content/business";
import { HERO_BURGER, dishCutout } from "@/content/food";
import { HOME_DEALS } from "@/content/menu";
import { pageMetadata } from "@/lib/seo";
import { kitchenNow } from "@/modules/pickups/pickup.rules";
import { Container } from "@/components/ui/container";
import { OpenStatusBadge } from "@/components/business/open-status-badge";
import { toOrderDish } from "@/components/order/dish";
import { PickupRail } from "@/components/order/pickup-rail";
import { btn } from "@/components/shack/button";
import { DealStack } from "@/components/shack/deal-stack";
import { DishDial, type DialDish } from "@/components/shack/dish-dial";
import { HeatField } from "@/components/shack/heat-field";
import { loadDeals, loadFavourites, loadPickupDays } from "./_lib/queries";

export const metadata: Metadata = pageMetadata({
  title: "The Shack | Burgers, Pizza & Shawarma in Park View City, Lahore",
  absoluteTitle: true,
  description: BUSINESS.description,
  path: "/",
});

export default async function HomePage() {
  const [favourites, allDeals] = await Promise.all([loadFavourites(), loadDeals()]);
  const map = mapLinks();

  const dial = favourites.flatMap((d): DialDish[] => {
    const cut = dishCutout(d);
    const dish = toOrderDish(d);
    const image = cut ?? (dish.image ? { src: dish.image, width: 900, height: 900 } : null);
    return image ? [{ ...dish, image, round: !cut }] : [];
  });
  const chosen = HOME_DEALS.flatMap((slug) => allDeals.find((d) => d.slug === slug) ?? []);
  const deals = (chosen.length ? chosen : allDeals.slice(0, 4)).map((d) => ({ dish: toOrderDish(d), cut: dishCutout(d) }));

  return (
    <>
      <section aria-labelledby="hero-title" className="relative isolate flex min-h-[max(100svh,40rem)] flex-col overflow-hidden text-silver-50">
        <HeatField cx={0.5} cy={0.4} className="-z-20" />
        <h1 id="hero-title" className="display pt-[8.5rem] text-center md:pt-[max(6.75rem,14svh)]">
          <span className="smash-word display-flat block text-[11.7vw] whitespace-nowrap">Smashed</span>{" "}
          <span className="hero-order smash-late mt-2 block text-[14.5vw] md:mt-[2vh] md:flex md:justify-between md:px-[4vw] md:text-[9vw]">
            <span>to</span> <span>order</span>
          </span>
        </h1>

        <div data-lift className="pointer-events-none relative mx-auto mt-[1vw] w-[94vw] md:absolute md:top-[23svh] md:left-1/2 md:mt-0 md:-ml-[min(23vw,43svh)] md:w-[min(46vw,86svh)]">
          <div className="smash-burger">
            <div className="hover-float" data-loop>
              <Image src={HERO_BURGER.src} alt="Double smash burger dripping with melted cheese and sauce" width={HERO_BURGER.width} height={HERO_BURGER.height} preload sizes="(min-width: 768px) 46vw, 94vw" className="hero-burger h-auto w-full" />
            </div>
          </div>
        </div>

        <div className="smash-late relative z-10 mt-auto flex flex-col gap-6 px-5 pt-6 pb-32 md:flex-row md:items-end md:justify-between md:px-[4vw] md:pb-12">
          <div className="max-w-sm">
            <p className="text-lg leading-relaxed font-medium">Zinger and smash burgers, pizza, shawarma and wings in Park View City, Lahore. Collect it hot and pay at the counter.</p>
            <Link href="/menu" className={btn("hot", "mt-5 h-14 px-8 text-lg")}>
              Start your order
            </Link>
          </div>
        </div>
      </section>

      {dial.length > 0 ? (
        <section aria-labelledby="dial-title">
          <h2 id="dial-title" className="sr-only">
            What to order first
          </h2>
          <DishDial dishes={dial} />
        </section>
      ) : null}

      <div aria-hidden="true" className="overflow-hidden bg-ink-950 py-10 sm:py-16">
        {[0, 1].map((row) => (
          <p key={row} data-slide={row === 0 ? "-1" : "1"} className={`display display-flat w-max pb-[0.2em] text-[clamp(3.25rem,9.5vw,9rem)] whitespace-nowrap ${row === 0 ? "heat-text" : "slogan-line -ml-[60vw]"}`}>
            {Array.from({ length: 4 }, () => (row === 0 ? "Come hungry" : "Leave happy")).join("   ")}
          </p>
        ))}
      </div>

      <section aria-labelledby="sauce-title" data-theme="dark" className="relative bg-ink-950">
        <div data-grow className="relative isolate flex h-[92svh] min-h-[34rem] items-end overflow-hidden md:h-[112svh]">
          <Image src="/food/wings-sauce-pour.webp" alt="Hot sauce pouring over crispy fried chicken wings" fill sizes="100vw" className="-z-10 object-cover object-[50%_62%]" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-ink-950 via-ink-950/45 via-35% to-transparent" />
          <Container className="pb-14 md:pb-24">
            <h2 id="sauce-title" className="display display-flat max-w-[9ch] text-[clamp(3rem,10.5vw,10rem)]">
              Drown it in sauce
            </h2>
            <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-5">
              <p className="max-w-[38ch] text-lg leading-relaxed">Plain, honey glazed, dynamite or buffalo. Five dips to dunk them in.</p>
              <Link href="/menu" className={btn("hot", "h-13 px-7 text-lg")}>
                See the full menu
              </Link>
            </div>
          </Container>
        </div>
      </section>

      {deals.length > 0 ? (
        <section aria-labelledby="deals-title" className="bg-ink-950">
          <Container className="pt-20 pb-24 sm:pt-32 sm:pb-36">
            <div data-reveal="heading" className="mb-10 flex flex-wrap items-end justify-between gap-6 sm:mb-14">
              <h2 id="deals-title" data-split className="display max-w-[12ch] text-[clamp(2.75rem,7.5vw,6.5rem)] text-silver-50">
                Deals for one or the whole family
              </h2>
              <Link href="/menu/deals" className={btn("glass", "h-13 px-7")}>
                All {allDeals.length} deals
              </Link>
            </div>
            <DealStack deals={deals} />
          </Container>
        </section>
      ) : null}

      <section aria-labelledby="pickup-title" className="bg-glow text-night [--focus:#0e0720]">
        <Container className="grid gap-14 py-20 sm:py-32 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
          <div>
            <h2 id="pickup-title" className="display text-[clamp(2.75rem,7vw,6rem)]">
              Pick your minute
            </h2>
            <ol className="mt-10 grid gap-6 text-lg leading-relaxed">
              {[
                ["Fill your order.", "Choose from the menu. No account needed."],
                WEBSITE_ORDERS
                  ? ["Choose a pickup time.", "You only see times the kitchen still has room for."]
                  : ["Send it on WhatsApp.", "Your dishes, total and pickup time are written out for you. We reply to confirm."],
                ["Collect and pay.", "Give your name at the counter and take it home hot."],
              ].map(([title, text], i) => (
                <li key={title} className="flex gap-5">
                  <span aria-hidden="true" className="display display-slim w-8 shrink-0 text-4xl leading-none">
                    {i + 1}
                  </span>
                  <span className="max-w-[40ch]">
                    <strong className="block text-xl">{title}</strong>
                    {text}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="self-end">
            <Suspense fallback={<p className="min-h-80 text-xl font-semibold">Loading pickup times…</p>}>
              <PickupTimes />
            </Suspense>
          </div>
        </Container>
      </section>

      <section aria-labelledby="visit-title" className="bg-ink-950">
        <Container className="grid gap-12 py-20 sm:py-32 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
          <div className="relative min-h-[26rem] overflow-hidden rounded-[2.5rem] lg:min-h-[42rem]">
            <Image src="/food/tender-dunk.webp" alt="A crispy chicken tender being dunked in creamy sauce" fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover object-[50%_40%]" data-parallax="5" />
          </div>
          <div className="self-center">
            <blockquote data-fill className="display display-slim text-[clamp(2rem,4.4vw,3.75rem)] leading-[1.02] text-silver-50"><QuoteWords text="“Everything was awesome, food, service and everything”" /></blockquote>
            <p className="mt-6 text-lg">
              From a Google review. Rated{" "}
              <a href={BUSINESS.mapsUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-gold-300 underline underline-offset-4">
                {GOOGLE_RATING.score} out of 5 by {GOOGLE_RATING.count} people<span className="sr-only"> (opens Google Maps in a new tab)</span>
              </a>
              , {GOOGLE_RATING.checked}.
            </p>
            <h2 id="visit-title" className="mt-14 text-2xl font-bold text-silver-50">
              Collect from our counter in Park View City
            </h2>
            <address className="mt-3 text-lg leading-relaxed not-italic">
              {BUSINESS.address}, {BUSINESS.city}
              <br />
              {BUSINESS.locationNote}
            </address>
            <p className="mt-3 text-lg">
              {HOURS_DISPLAY[0].days}, {HOURS_DISPLAY[0].hours}
              {HOURS_CONFIRMED ? null : <span className="block text-base">Hours can change, so call ahead if you&apos;re coming late.</span>}
            </p>
            <p className="mt-3 text-lg">{FREE_DELIVERY}.</p>
            <OpenStatusBadge className="mt-4" />
            <div className="mt-8 flex flex-wrap gap-4">
              <a href={map.directions} target="_blank" rel="noopener noreferrer" className={btn("hot", "h-13 px-7")}>
                Get directions
                <span className="sr-only"> (opens Google Maps in a new tab)</span>
              </a>
              <a href={TEL_HREF} className={btn("glass", "h-13 px-7")}>
                Call {BUSINESS.phone}
              </a>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

/** Read live from the database, so it is sent after the rest of the page instead of holding it up. */
async function PickupTimes() {
  const nextDay = (await loadPickupDays()).find((d) => d.slots.some((s) => s.available));
  if (!nextDay) {
    return (
      <p className="text-xl font-semibold">
        Online pickup times aren&apos;t loading. Call{" "}
        <a href={TEL_HREF} className="underline underline-offset-4">
          {BUSINESS.phone}
        </a>{" "}
        to order.
      </p>
    );
  }
  return (
    <>
      <p className="mb-5 text-xl font-semibold">{nextDay.date === kitchenNow().date ? "Next free pickup times today" : "First pickup times tomorrow"}</p>
      <PickupRail day={nextDay} />
    </>
  );
}

/** One span per word, so the review can light up word by word as it is scrolled through. */
function QuoteWords({ text }: { text: string }) {
  return text.split(" ").map((word, i) => (
    <span key={i}>
      {i > 0 ? " " : null}
      <span data-word>{word}</span>
    </span>
  ));
}
