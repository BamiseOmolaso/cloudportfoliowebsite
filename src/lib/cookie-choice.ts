import Cookies from "js-cookie";

/** Remembers the answer to the cookie banner. */
export const CHOICE_COOKIE = "cookie_choice";
/** A random number, set only after "Allow analytics", so a later visit can be recognised. */
export const VISITOR_COOKIE = "visitor_id";
/** Sent to the page by the "Change my cookie choice" button; the banner listens for it. */
export const OPEN_BANNER_EVENT = "open-cookie-banner";
/** Both cookies last this long, then the visitor is asked again. The privacy policy says so. */
export const COOKIE_DAYS = 180;

export type CookieChoice = "analytics" | "essential";

/** Cookies of the first banner, whose choices controlled nothing. Removed when found. */
const OLD_COOKIES = [
  "portfolio_cookie_consent",
  "portfolio_cookie_preferences",
];

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The visitor's number, but only when they allowed analytics and it looks genuine. */
export function allowedVisitorId(
  choice: string | undefined,
  id: string | undefined,
): string | null {
  return choice === "analytics" && id && UUID.test(id) ? id : null;
}

export function readChoice(): CookieChoice | null {
  const value = Cookies.get(CHOICE_COOKIE);
  return value === "analytics" || value === "essential" ? value : null;
}

/** A random UUID. `crypto.randomUUID` is missing on plain http, so build it by hand. */
function randomId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (n) => n.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/** Saves the answer and does what it says: sets the visitor cookie, or deletes it. */
export function saveChoice(choice: CookieChoice): void {
  const options = {
    expires: COOKIE_DAYS,
    sameSite: "lax" as const,
    secure: window.location.protocol === "https:",
  };
  Cookies.set(CHOICE_COOKIE, choice, options);
  if (choice === "analytics") {
    Cookies.set(
      VISITOR_COOKIE,
      Cookies.get(VISITOR_COOKIE) ?? randomId(),
      options,
    );
  } else {
    Cookies.remove(VISITOR_COOKIE);
  }
  OLD_COOKIES.forEach((name) => Cookies.remove(name));
}
