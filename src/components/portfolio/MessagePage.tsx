import type { ReactNode } from "react";
import { fontVars } from "@/app/fonts";

/** A page with one short message and what to do next: page not found, something went wrong. */
export default function MessagePage({
  label,
  title,
  body,
  children,
}: {
  label?: string;
  title: string;
  body: string;
  /** The buttons. */
  children: ReactNode;
}) {
  return (
    <div className={`pf pf-embed pf-message ${fontVars}`} data-theme="dark">
      <div className="wrap">
        {label && <span className="label">{label}</span>}
        <h1>{title}</h1>
        <p>{body}</p>
        <div className="ctas">{children}</div>
      </div>
    </div>
  );
}
