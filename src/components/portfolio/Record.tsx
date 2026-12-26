import {
  certifications,
  clinical,
  experience,
  record,
  writing,
} from "@/content/portfolio";
import MapRows from "./MapRows";

/** Experience, certifications and skills. */
export function Record({
  content = record,
  jobs = experience,
  certs = certifications,
}: {
  content?: typeof record;
  jobs?: typeof experience;
  certs?: typeof certifications;
}) {
  return (
    <section className="block" id="record">
      <div className="sec-head rise">
        <span className="label">{content.label}</span>
        <h2>{content.title}</h2>
      </div>
      <div className="cols rise">
        <div>
          <p className="sub">{content.experienceHeading}</p>
          <div className="tl">
            {jobs.map((e, i) => (
              <div className="tl-i" key={i}>
                <span className="when">{e.when}</span>
                <div>
                  <h3>{e.title}</h3>
                  <p className="org">{e.org}</p>
                  <p className="d">{e.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="sub">{content.certificationsHeading}</p>
          <div>
            {content.registration && (
              <div className="item">
                <span>{content.registration}</span>
                <span className="yr">{content.registrationYear}</span>
              </div>
            )}
            {certs.map((c, i) => (
              <div className="item" key={i}>
                <span>{c.name}</span>
                <span className="yr">{c.year}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Clinical habits that carry into operations. */
export function Clinical({
  content = clinical,
}: {
  content?: typeof clinical;
}) {
  return (
    <section className="block" id="clinical">
      <div className="sec-head rise">
        <span className="label">{content.label}</span>
        <h2>{content.title}</h2>
      </div>
      <div className="rise">
        <MapRows rows={content.rows} />
      </div>
    </section>
  );
}

/** Write-ups, talks and the architecture guide. */
export function Writing() {
  return (
    <section className="block" id="writing">
      <div className="sec-head rise">
        <span className="label">{writing.label}</span>
        <h2>{writing.title}</h2>
      </div>
      <div className="writing rise">
        {writing.cards.map((c) => (
          <a
            className="wcard"
            key={c.title}
            href={c.href}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="label">{c.kind}</span>
            <h3>{c.title}</h3>
            <p>{c.body}</p>
            <span className="go">{c.cta}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
