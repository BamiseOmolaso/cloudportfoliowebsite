import { hostingStory } from "@/content/portfolio";
import ActionLink from "./ActionLink";

/** The three places this website has lived, and what each one taught me. */
export default function HostingStory({
  content = hostingStory,
}: {
  content?: typeof hostingStory;
}) {
  return (
    <section className="block" id="hosting">
      <div className="sec-head rise">
        <span className="label">{content.label}</span>
        <h2>{content.title}</h2>
        {content.intro && <p>{content.intro}</p>}
      </div>
      <ol className="tf three rise">
        {content.steps.map((s, i) => (
          <li className="tf-step" key={i}>
            <span className="tf-n" aria-hidden="true">
              {i + 1}
            </span>
            <span className="tf-when">{s.when}</span>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
            <span className="chip">{s.concept}</span>
          </li>
        ))}
      </ol>
      <p className="more">
        <ActionLink link={content.link} primary />
      </p>
    </section>
  );
}
