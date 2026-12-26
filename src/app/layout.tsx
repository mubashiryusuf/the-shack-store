import type { Metadata, Viewport } from "next";
import { Anybody, Onest } from "next/font/google";
import { siteUrl } from "@/lib/env";
import { BUSINESS, SEO_KEYWORDS } from "@/content/business";
import "./globals.css";

/** Display face with a width axis, so headlines can be squashed flat like a smash patty. */
const sign = Anybody({ variable: "--font-sign", subsets: ["latin"], axes: ["wdth"], display: "swap" });
const body = Onest({ variable: "--font-body", subsets: ["latin"], display: "swap" });

const TITLE = "The Shack, Park View City Lahore: takeaway smash burgers, chicken and pizza";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: TITLE, template: `%s | ${BUSINESS.name}` },
  description: BUSINESS.description,
  applicationName: BUSINESS.name,
  keywords: SEO_KEYWORDS,
  openGraph: { type: "website", siteName: BUSINESS.name, title: TITLE, description: BUSINESS.description, locale: "en_PK" },
  twitter: { card: "summary_large_image", title: TITLE, description: BUSINESS.description },
};

export const viewport: Viewport = { themeColor: "#0e0720" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${sign.variable} ${body.variable} h-full antialiased`}>
      {/* Browser extensions (e.g. ColorZilla) inject attributes into <body> before hydration. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
