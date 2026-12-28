import Link from "next/link";
import { GENERAL_ENQUIRY, whatsappLink } from "@/content/business";
import type { StoreInfo } from "@/content/store-info";
import { LEGAL_LAST_UPDATED, type LegalSection } from "@/content/legal";
import { Container } from "@/components/ui/container";

const lastUpdated = new Date(`${LEGAL_LAST_UPDATED}T00:00:00`).toLocaleDateString("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Body of a policy page: a contents list, the numbered sections and a contact block. */
export function LegalDocument({ sections, info }: { sections: LegalSection[]; info: StoreInfo }) {
  return (
    <section className="py-12 sm:py-16">
      <Container narrow>
        <p className="text-xs text-silver-500">Last updated: {lastUpdated}</p>

        <div className="mt-12 flex flex-col gap-12">
          {sections.map((s) => (
            <article key={s.id} id={s.id} aria-labelledby={`${s.id}-heading`} className="scroll-mt-8">
              <h2 id={`${s.id}-heading`} className="text-2xl font-bold text-silver-50">
                {s.title}
              </h2>
              {s.intro ? <p className="mt-4 leading-relaxed text-silver-300">{s.intro}</p> : null}
              {s.points?.length ? (
                <ul className="mt-4 flex list-disc flex-col gap-2.5 pl-5 leading-relaxed text-silver-400 marker:text-gold-400">
                  {s.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              ) : null}
              {s.note ? <p className="mt-4 text-sm leading-relaxed text-silver-400">{s.note}</p> : null}
            </article>
          ))}

          <article id="contact" className="scroll-mt-8 rounded-2xl border border-ink-700 bg-ink-900 p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-silver-50">Questions?</h2>
            <p className="mt-4 leading-relaxed text-silver-300">
              If you have any questions about this or an order, please get in touch. Message us on{" "}
              <a
                href={whatsappLink(info, GENERAL_ENQUIRY)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gold-300 underline-offset-4 hover:underline"
              >
                WhatsApp
                <span className="sr-only"> (opens in a new tab)</span>
              </a>{" "}
              or call {info.phone}
              {info.email ? (
                <>
                  , or email{" "}
                  <a href={`mailto:${info.email}`} className="text-gold-300 underline-offset-4 hover:underline">
                    {info.email}
                  </a>
                </>
              ) : null}
              . You can also visit our{" "}
              <Link href="/contact" className="text-gold-300 underline-offset-4 hover:underline">
                Find us page
              </Link>
              .
            </p>
          </article>
        </div>
      </Container>
    </section>
  );
}
