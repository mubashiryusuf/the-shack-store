import Link from "next/link";
import { ArrowUp, Bike, Clock3, MapPin, MessageCircle, Phone } from "lucide-react";
import type { SiteSettingsDTO } from "@/modules/settings/settings.types";
import { BUSINESS, FREE_DELIVERY, GENERAL_ENQUIRY, WEBSITE_ORDERS, whatsappLink } from "@/content/business";
import { storeInfo } from "@/content/store-info";
import { Container } from "@/components/ui/container";
import { Logo } from "./logo";

const linkCls = "inline-flex min-h-11 items-center text-silver-200 underline-offset-4 transition-colors hover:text-glow";
const headingCls = "mb-2 text-lg font-bold text-white";
const iconCls = "size-10 shrink-0 rounded-full bg-glow/10 p-2.5 text-glow ring-1 ring-glow/45";

/** Logo and slogan, link columns, contact details, the neon name and a legal bar. */
export function SiteFooter({ settings, sections }: { settings: SiteSettingsDTO; sections: { slug: string; name: string }[] }) {
  const info = storeInfo(settings);
  // Social links appear once they are filled in under Admin → Settings.
  const social = [
    { label: "Instagram", href: settings.instagramUrl || BUSINESS.instagramUrl },
    { label: "Facebook", href: settings.facebookUrl || BUSINESS.facebookUrl },
    { label: "TikTok", href: settings.tiktokUrl },
  ].filter((s) => s.href);
  const half = Math.ceil(sections.length / 2);

  return (
    <footer data-theme="dark" className="relative isolate overflow-hidden bg-night text-white">
      <div aria-hidden="true" className="absolute -bottom-60 left-1/2 -z-10 h-[34rem] w-[90rem] max-w-[160vw] -translate-x-1/2 bg-[radial-gradient(closest-side,rgb(184_31_92/0.5),rgb(65_16_86/0.35)_55%,transparent)]" />
      <div aria-hidden="true" className="footer-edge" data-loop />

      <Container className="grid gap-12 pt-20 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-4">
          <Logo storeName={settings.storeName} logoUrl={settings.logoUrl} large />
          <p className="mt-6 max-w-[36ch] text-lg leading-relaxed">Burgers, pizza, shawarmas and family deals. Order {WEBSITE_ORDERS ? "online" : "on WhatsApp"} and collect it hot, or call us for free home delivery.</p>
          {social.length > 0 ? (
            <ul className="mt-6 flex flex-wrap gap-3">
              {social.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="glass-btn inline-flex h-11 items-center rounded-full px-5 font-medium">
                    {s.label}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:col-span-5">
          {sections.length > 0 ? (
            <div className="col-span-2">
              <h2 className={headingCls}>Menu</h2>
              <div className="grid grid-cols-2 gap-x-8">
                {[sections.slice(0, half), sections.slice(half)].map((list, i) => (
                  <ul key={i}>
                    {list.map((s) => (
                      <li key={s.slug}>
                        <Link href={`/menu/${s.slug}`} className={linkCls}>
                          {s.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            </div>
          ) : null}
          <div>
            <h2 className={headingCls}>Your order</h2>
            <ul>
              {[
                ["/order", "Place an order"],
                ...(WEBSITE_ORDERS ? [["/my-order", "Follow my order"]] : []),
                ["/contact", "Find us"],
                ["/terms", "Terms"],
                ["/privacy", "Privacy"],
              ].map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className={linkCls}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="lg:col-span-3">
          <h2 className={headingCls}>Get in touch</h2>
          <address className="mt-4 grid gap-5 not-italic">
            <a href={info.telHref} className="flex items-center gap-4 font-bold hover:text-glow">
              <Phone className={iconCls} aria-hidden="true" />
              {info.phone}
            </a>
            <a href={whatsappLink(info, GENERAL_ENQUIRY)} target="_blank" rel="noopener noreferrer" data-wa="footer" className="flex items-center gap-4 font-bold hover:text-glow">
              <MessageCircle className={iconCls} aria-hidden="true" />
              <span>
                WhatsApp<span className="sr-only"> (opens in a new tab)</span>
              </span>
            </a>
            <a href={info.directions} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 leading-snug hover:text-glow">
              <MapPin className={iconCls} aria-hidden="true" />
              <span>
                {info.address}
                <span className="sr-only"> (opens Google Maps in a new tab)</span>
              </span>
            </a>
            <p className="flex items-center gap-4 leading-snug">
              <Clock3 className={iconCls} aria-hidden="true" />
              <span>
                {info.hoursText.map((h) => (
                  <span key={h.days} className="block">
                    {h.days}, {h.hours}
                  </span>
                ))}
              </span>
            </p>
            <p className="flex items-center gap-4 leading-snug">
              <Bike className={iconCls} aria-hidden="true" />
              {FREE_DELIVERY}
            </p>
          </address>
        </div>
      </Container>

      {/* The shop sign, wall to wall. It flickers on the first time it is reached. */}
      <div aria-hidden="true" className="mt-16 px-4 select-none sm:px-8">
        <svg viewBox="0 0 1000 250" className="neon-sign mx-auto block h-auto w-full max-w-7xl overflow-visible" data-neon>
          <text x="500" y="222" textAnchor="middle" textLength="984" lengthAdjust="spacingAndGlyphs">
            {settings.storeName.toUpperCase()}
          </text>
        </svg>
        <p className="mt-2 text-center text-[clamp(1rem,2.6vw,2rem)] font-semibold text-glow">{BUSINESS.tagline}</p>
      </div>

      <Container className="mt-10 flex flex-wrap items-center justify-between gap-x-6 border-t border-white/15 pt-4 pb-32 text-silver-300">
        <p>
          © {new Date().getFullYear()} {settings.storeName}, {BUSINESS.city}. Prices in PKR.
        </p>
        <a href="#top" className={linkCls}>
          Back to the top
          <ArrowUp className="ml-2 size-4" aria-hidden="true" />
        </a>
      </Container>
    </footer>
  );
}
