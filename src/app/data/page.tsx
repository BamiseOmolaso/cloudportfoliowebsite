import PortfolioShell from "@/components/portfolio/PortfolioShell";
import SiteFooter from "@/components/portfolio/SiteFooter";
import TrackPage from "@/components/portfolio/TrackPage";
import { dataProjectCards, newsletter } from "@/content/portfolio";
import { focusOf } from "@/content/focus";
import { withEdits } from "@/content/lists";
import { isShown } from "@/content/sections";
import { guardPage } from "@/lib/focus";
import { getOverrides, layoutFor, footerLocation } from "@/lib/site-content";
import { fontVars } from "../fonts";

export const metadata = {
  title: "Data projects",
  description:
    "Data projects: dashboards, forecasting and machine-learning models, with live apps and code where public.",
  alternates: { canonical: "/data" },
};

export const dynamic = "force-dynamic";

export default async function DataPage() {
  await guardPage("/data");
  const o = await getOverrides();
  const homeContact = isShown(layoutFor("home", o), "contact");

  return (
    <PortfolioShell
      className={fontVars}
      onHome={false}
      contactHref={homeContact ? undefined : "/contact"}
    >
      <div className="wrap page-top" id="main">
        <TrackPage
          track="data"
          items={withEdits("dataProjectCards", dataProjectCards, o)}
          both={focusOf(o) === "both"}
        />
        <SiteFooter
          newsletter={withEdits("newsletter", newsletter, o)}
          location={footerLocation(o)}
        />
      </div>
    </PortfolioShell>
  );
}
