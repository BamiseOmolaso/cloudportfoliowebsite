import NextLink from "next/link";
import type { Link } from "@/content/portfolio";

/** A button to a page of this site, or to another site in a new tab. */
export default function ActionLink({
  link,
  about,
  primary = false,
}: {
  link: Link;
  /** What the button is about, for screen readers: several buttons can share a label. */
  about?: string;
  primary?: boolean;
}) {
  const className = primary ? "btn primary" : "btn";
  const label = about ? `${link.label}: ${about}` : undefined;
  return link.href.startsWith("/") ? (
    <NextLink className={className} href={link.href} aria-label={label}>
      {link.label} →
    </NextLink>
  ) : (
    <a
      className={className}
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
    >
      {link.label} →
    </a>
  );
}
