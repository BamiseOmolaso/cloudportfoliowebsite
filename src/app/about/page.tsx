import Contact from "@/components/portfolio/Contact";
import PortfolioShell from "@/components/portfolio/PortfolioShell";
import { Clinical, Record } from "@/components/portfolio/Record";
import SiteFooter from "@/components/portfolio/SiteFooter";
import {
  certifications,
  clinical,
  contact,
  experience,
  newsletter,
  record,
} from "@/content/portfolio";
import { withEdits } from "@/content/lists";
import { isShown } from "@/content/sections";
import { getOverrides, layoutFor, footerLocation } from "@/lib/site-content";
import { Fragment } from "react";
import { fontVars } from "../fonts";

export const metadata = {
  title: "About",
  description:
    "Where Dr. Bamise Omolaso has worked, what they hold, why a doctor moved into platform and DevOps engineering, and what they write about.",
  alternates: { canonical: "/about" },
};

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const o = await getOverrides();
  const layout = layoutFor("about", o);
  const homeContact = isShown(layoutFor("home", o), "contact");

  const parts: Record<string, React.ReactNode> = {
    record: (
      <Record
        content={withEdits("record", record, o)}
        jobs={withEdits("experience", experience, o)}
        certs={withEdits("certifications", certifications, o)}
      />
    ),
    clinical: <Clinical content={withEdits("clinical", clinical, o)} />,
    contact: (
      <Contact
        content={withEdits("contact", contact, o)}
        clientWork={isShown(layoutFor("contact", o), "clientWork")}
      />
    ),
  };

  return (
    <PortfolioShell
      className={fontVars}
      onHome={false}
      contactHref={homeContact ? undefined : "/contact"}
    >
      <div className="wrap page-top" id="main">
        {layout
          .filter((s) => s.visible)
          .map((s) => (
            <Fragment key={s.id}>{parts[s.id]}</Fragment>
          ))}
        <SiteFooter
          newsletter={withEdits("newsletter", newsletter, o)}
          location={footerLocation(o)}
        />
      </div>
    </PortfolioShell>
  );
}
