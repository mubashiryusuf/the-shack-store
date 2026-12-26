import Link from "next/link";
import { WEBSITE_ORDERS } from "@/content/business";
import { btn } from "@/components/shack/button";

export function NotFoundContent() {
  return (
    <section className="flex flex-1 items-center justify-center px-6 pt-36 pb-24 text-center">
      <div>
        <h1 className="display text-4xl text-silver-50 sm:text-6xl">This page isn&apos;t on the menu</h1>
        <p className="mx-auto mt-5 max-w-md text-lg">The link may be old or mistyped. These still work:</p>
        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <Link href="/menu" className={btn("hot", "h-12 px-6")}>
            See the menu
          </Link>
          <Link href={WEBSITE_ORDERS ? "/my-order" : "/contact"} className={btn("glass", "h-12 px-6")}>
            {WEBSITE_ORDERS ? "Find my order" : "Find us"}
          </Link>
        </div>
      </div>
    </section>
  );
}
