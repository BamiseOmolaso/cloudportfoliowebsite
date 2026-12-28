"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, inputClass } from "./ui";
import type { Found } from "@/content/search";

/** The same as in content/search.ts, which would bring all the site's text into this page. */
const MIN_QUERY = 2;

/** Type words from the site and go straight to the box where they are edited. */
export default function SiteSearch() {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Found[] | null>(null);
  const [failed, setFailed] = useState(false);
  const words = query.trim();

  useEffect(() => {
    setFailed(false);
    setFound(null);
    if (words.length < MIN_QUERY) return;
    const stop = new AbortController();
    // Wait for a pause in the typing, and drop the answer to an older search.
    const timer = setTimeout(() => {
      fetch(`/api/admin/search?q=${encodeURIComponent(words)}`, {
        signal: stop.signal,
      })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
        .then(setFound)
        .catch(() => {
          if (!stop.signal.aborted) setFailed(true);
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [words]);

  return (
    <Card className="mb-6 p-5">
      <label
        htmlFor="site-search"
        className="mb-1.5 block text-sm font-medium text-gray-200"
      >
        Find text to edit
      </label>
      <input
        id="site-search"
        type="search"
        value={query}
        maxLength={100}
        autoComplete="off"
        placeholder="Type words you see on the site"
        onChange={(e) => setQuery(e.target.value)}
        className={inputClass}
      />
      <p role="status" className="mt-2 text-sm text-gray-400 empty:hidden">
        {failed
          ? "The search did not work. Try again."
          : found &&
            (found.length === 0
              ? "Nothing found. Words inside drawings, menu names and some headings can't be edited here."
              : `${found.length} found`)}
      </p>
      {found && found.length > 0 && (
        <ul className="mt-3 divide-y divide-gray-800 rounded-lg border border-gray-800">
          {found.map((f) => (
            <li key={f.href}>
              <Link
                href={f.href}
                className="block px-3 py-3 hover:bg-gray-800 focus-visible:bg-gray-800"
              >
                <span className="block text-xs text-gray-400">{f.place}</span>
                <span className="block text-sm font-medium text-white">
                  {f.title}
                </span>
                {f.text && (
                  <span className="block break-words text-sm text-gray-400">
                    {f.text}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
