"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import PortfolioShell from "@/components/portfolio/PortfolioShell";
import SiteFooter from "@/components/portfolio/SiteFooter";

// These pages bring their own header, footer and full-bleed layout, so nothing
// may wrap them. Only the exact address counts, so that a wrong one under it
// (/about/nothing) gets the header and footer around "page not found".
const BARE_ROUTES = ["/", "/about", "/learning", "/data", "/cloud", "/cv"];

// The admin panel, with everything under it, has its own sidebar layout.
const ADMIN_ROUTES = ["/admin"];

// The sign-in screen keeps the plain header and footer.
const LEGACY_ROUTES = ["/login"];

const matches = (routes: string[], pathname: string) =>
  routes.some((r) => pathname === r || pathname.startsWith(`${r}/`));

export default function SiteChrome({
  children,
  fontClass,
  location,
}: {
  children: React.ReactNode;
  /** Font CSS-variable classes for the new header and footer (app/fonts.ts). */
  fontClass: string;
  /** The footer location saved in the admin. */
  location?: string;
}) {
  const pathname = usePathname() ?? "";

  if (BARE_ROUTES.includes(pathname) || matches(ADMIN_ROUTES, pathname))
    return <main>{children}</main>;

  if (matches(LEGACY_ROUTES, pathname)) {
    return (
      <>
        <Navbar />
        <main className="min-h-screen pt-16">{children}</main>
        <Footer />
      </>
    );
  }

  // Public pages (blog, projects, about, contact, ...): the new header and
  // footer around the page's existing content, which keeps its own styling.
  return (
    <>
      <PortfolioShell className={fontClass} variant="bar" />
      <main id="main" className="min-h-screen pt-16">
        {children}
      </main>
      <div className={`pf pf-end ${fontClass}`}>
        <div className="wrap">
          <SiteFooter location={location} />
        </div>
      </div>
    </>
  );
}
