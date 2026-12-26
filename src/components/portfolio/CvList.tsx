import Link from "next/link";
import { format } from "date-fns";
import { cvPage, type Certification } from "@/content/portfolio";
import { ToolChip } from "./BrandIcon";

export interface PublicCv {
  id: string;
  name: string;
  summary: string;
  tags: string[];
  href: string;
  /** The Word copy, when there is one. */
  docxHref?: string;
  updated: Date;
}

/** The CVs switched on in the admin, then certifications and one way to get in touch. */
export default function CvList({
  cvs,
  certifications,
  registration = "",
  contactHref,
}: {
  cvs: PublicCv[];
  certifications: Certification[];
  /** The GMC line; empty when it is switched off. */
  registration?: string;
  contactHref: string;
}) {
  const empty = cvs.length === 0;
  return (
    <section className="block" aria-labelledby="cv-title">
      <div className="sec-head rise">
        <span className="label">{cvPage.label}</span>
        <h2 id="cv-title">{empty ? cvPage.emptyTitle : cvPage.title}</h2>
        {(empty || cvPage.intro) && (
          <p>{empty ? cvPage.emptyBody : cvPage.intro}</p>
        )}
        {empty && (
          <p>
            <Link className="btn primary" href={contactHref}>
              {cvPage.emptyCta}
            </Link>
          </p>
        )}
      </div>
      {!empty && (
        <>
          <div className="projects">
            {cvs.map((cv) => (
              <article className="proj rise" key={cv.id}>
                <div className="proj-top">
                  <h3>{cv.name}</h3>
                  <span className="status">
                    Updated {format(cv.updated, "MMM yyyy")}
                  </span>
                </div>
                {cv.summary && <p>{cv.summary}</p>}
                {cv.tags.length > 0 && (
                  <div className="chips">
                    {cv.tags.map((t) => (
                      <ToolChip key={t} label={t} />
                    ))}
                  </div>
                )}
                <div className="cv-actions">
                  <a
                    className="btn primary"
                    href={cv.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${cvPage.view}: ${cv.name}`}
                  >
                    {cvPage.view} →
                  </a>
                  {cv.docxHref && (
                    <a
                      className="btn"
                      href={cv.docxHref}
                      download
                      aria-label={`${cvPage.word}: ${cv.name}`}
                    >
                      {cvPage.word}
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
          <div className="cv-strip rise">
            <ul>
              {registration && <li>{registration}</li>}
              {certifications.map((c) => (
                <li key={c.name}>
                  {c.name} ({c.year})
                </li>
              ))}
            </ul>
            <Link className="btn" href={contactHref}>
              {cvPage.contact}
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
