import CvList from "@/components/portfolio/CvList";
import PortfolioShell from "@/components/portfolio/PortfolioShell";
import SiteFooter from "@/components/portfolio/SiteFooter";
import { certifications, newsletter } from "@/content/portfolio";
import { withOverrides } from "@/content/editable";
import { isShown } from "@/content/sections";
import { getVisibleCvs } from "@/lib/public-cvs";
import { footerLocation, getOverrides, layoutFor } from "@/lib/site-content";
import { fontVars } from "../fonts";

export const metadata = {
  title: "CV",
  description:
    "The CVs of Dr. Bamise Omolaso, with certifications and a way to get in touch.",
  alternates: { canonical: "/cv" },
};

export const dynamic = "force-dynamic";

export default async function CvPage() {
  const [o, cvs] = await Promise.all([getOverrides(), getVisibleCvs()]);
  const homeContact = isShown(layoutFor("home", o), "contact");

  return (
    <PortfolioShell
      className={fontVars}
      onHome={false}
      contactHref={homeContact ? undefined : "/contact"}
    >
      <div className="wrap page-top" id="main">
        <CvList
          cvs={cvs}
          certifications={withOverrides("certifications", certifications, o)}
          contactHref={homeContact ? "/#contact" : "/contact"}
        />
        <SiteFooter
          newsletter={withOverrides("newsletter", newsletter, o)}
          location={footerLocation(o)}
        />
      </div>
    </PortfolioShell>
  );
}
