"use client";

import { OPEN_BANNER_EVENT } from "@/lib/cookie-choice";

/** Opens the cookie banner again, so an earlier answer can be changed. */
export default function CookieChoiceButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_BANNER_EVENT))}
      className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-purple-700"
    >
      Change my cookie choice
    </button>
  );
}
