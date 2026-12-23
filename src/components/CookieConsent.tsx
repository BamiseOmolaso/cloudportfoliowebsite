"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  OPEN_BANNER_EVENT,
  readChoice,
  saveChoice,
  type CookieChoice,
} from "@/lib/cookie-choice";

/**
 * Asks once whether analytics cookies are allowed. Nothing optional is set before the
 * answer, and the two buttons look the same on purpose: saying no is as easy as saying yes.
 */
export default function CookieConsent() {
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  const [reopened, setReopened] = useState(false);
  const banner = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!readChoice()) setOpen(true);
    const reopen = () => {
      setReopened(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_BANNER_EVENT, reopen);
    return () => window.removeEventListener(OPEN_BANNER_EVENT, reopen);
  }, []);

  // Opened from the button: take the keyboard there. On a first visit, leave it alone.
  useEffect(() => {
    if (open && reopened) banner.current?.focus();
  }, [open, reopened]);

  if (!open || /^\/(admin|login)(\/|$)/.test(pathname)) return null;

  const answer = (choice: CookieChoice) => {
    saveChoice(choice);
    setOpen(false);
  };

  return (
    <section
      ref={banner}
      tabIndex={-1}
      aria-label="Cookie choice"
      className="pf pf-cookies"
      data-theme="dark"
    >
      <p>
        May I set one cookie to see whether visitors come back? There are no
        adverts, and the site works the same either way.{" "}
        <Link href="/privacy-policy#cookies">What each cookie does</Link>
      </p>
      <div className="ctas">
        <button
          type="button"
          className="btn"
          onClick={() => answer("essential")}
        >
          Essential only
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => answer("analytics")}
        >
          Allow analytics
        </button>
      </div>
    </section>
  );
}
