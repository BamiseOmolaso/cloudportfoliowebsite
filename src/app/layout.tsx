// Prevent build-time execution issues
export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import "./globals.css";
import "./portfolio.css";
import { fontVars, inter } from "./fonts";
import SiteChrome from "@/components/layout/SiteChrome";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import CookieConsent from "@/components/CookieConsent";
import PageViewTracker from "@/components/PageViewTracker";
import { HiddenPagesProvider } from "@/components/portfolio/HiddenPages";
import { focusCopy, focusOf } from "@/content/focus";
import { withEdits } from "@/content/lists";
import { hiddenPages } from "@/lib/focus";
import { footerLocation, getOverrides } from "@/lib/site-content";

const TITLE = "Dr. Bamise Omolaso — Platform & DevOps Engineer";
const DESCRIPTION =
  "Medical doctor turned platform & DevOps engineer. Secure, repeatable infrastructure with Terraform and CI/CD, documented in public. Projects, write-ups and the architecture behind this portfolio.";

// Absolute URLs for Open Graph/Twitter cards are built from this base.
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://portfolio.oluwabamiseomolaso.com.ng";

const metadataFor = (title: string, description: string): Metadata => ({
  metadataBase: new URL(SITE_URL),
  title,
  description,
  // No site-wide canonical here: a layout value is inherited by EVERY page, so each
  // page would call the home page its canonical address (and search engines would
  // treat the blog, projects and so on as copies of it). Pages set their own.
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Dr. Bamise Omolaso",
    title,
    description,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
  icons: {
    icon: [
      {
        url: "/favicon.svg",
        type: "image/svg+xml",
      },
      {
        url: "/favicon.ico",
        sizes: "any",
      },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
});

export async function generateMetadata(): Promise<Metadata> {
  const edits = await getOverrides();
  const focus = focusOf(edits);
  if (focus === "both") return metadataFor(TITLE, DESCRIPTION);
  const copy = withEdits("focusCopy", focusCopy, edits)[focus];
  return metadataFor(copy.pageTitle, copy.pageDescription);
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [edits, hidden] = await Promise.all([getOverrides(), hiddenPages()]);
  const location = footerLocation(edits);
  return (
    // Some phone browsers add their own attributes to <html> before React starts.
    <html lang="en" className="scroll-smooth" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="manifest" href="/site.webmanifest" />
        <meta name="theme-color" content="#1F2937" />
      </head>
      <body
        className={`${inter.variable} ${fontVars} font-sans bg-gray-950 text-white`}
      >
        <ErrorBoundary>
          <HiddenPagesProvider pages={hidden}>
            <SiteChrome fontClass={fontVars} location={location}>
              {children}
            </SiteChrome>
          </HiddenPagesProvider>
          <CookieConsent />
          <PageViewTracker />
        </ErrorBoundary>
      </body>
    </html>
  );
}
