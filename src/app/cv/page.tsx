import CvList from "@/components/portfolio/CvList";
import PortfolioShell from "@/components/portfolio/PortfolioShell";
import SiteFooter from "@/components/portfolio/SiteFooter";
import { certifications, newsletter } from "@/content/portfolio";
import { isInFocus } from "@/content/focus";
import { withEdits } from "@/content/lists";
import { isShown } from "@/content/sections";
import { getVisibleCvs } from "@/lib/public-cvs";
import {
  footerLocation,
  getOverrides,
  layoutFor,
  recordFor,
} from "@/lib/site-content";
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
  const gmc = recordFor(o);
  const homeContact = isShown(layoutFor("home", o), "contact");

  return (
    <PortfolioShell
      className={fontVars}
      onHome={false}
      contactHref={homeContact ? undefined : "/contact"}
    >
      <div className="wrap page-top" id="main">
        <CvList
          cvs={cvs.filter((c) => isInFocus(o, "cv", c.id, c.name))}
          certifications={withEdits("certifications", certifications, o)}
          registration={
            gmc.registration && `${gmc.registration} (${gmc.registrationYear})`
          }
          contactHref={homeContact ? "/#contact" : "/contact"}
        />
        <SiteFooter
          newsletter={withEdits("newsletter", newsletter, o)}
          location={footerLocation(o)}
        />
      </div>
    </PortfolioShell>
  );
}
