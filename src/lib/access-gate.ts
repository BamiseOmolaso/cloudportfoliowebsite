import { createPublicKey, type JsonWebKey, type KeyObject } from "crypto";
import * as jwt from "jsonwebtoken";
import { headers } from "next/headers";

/**
 * Checks that a request really came through Cloudflare Access, the emailed-code login in
 * front of the admin. Cloudflare adds a signed note (a JWT) to every request it lets
 * through; only Cloudflare can sign one. The site checks it as well, so the admin does not
 * depend on every address being listed correctly in Cloudflare.
 *
 * Off when both settings are blank (local development). With only one of them the admin
 * stays shut, and the log says why. See docs/infra/10-site-structure-and-content.md, section 8.
 */
const PROOF_HEADER = "cf-access-jwt-assertion";
const KEYS_LAST_MS = 12 * 60 * 60 * 1000;
/** A made-up note must not make us ask Cloudflare for its keys again and again. */
const ASK_AGAIN_AFTER_MS = 30 * 1000;

let known = { issuer: "", askedAt: 0, keys: new Map<string, KeyObject>() };

async function publicKey(
  issuer: string,
  id: string,
): Promise<KeyObject | null> {
  if (known.issuer !== issuer)
    known = { issuer, askedAt: 0, keys: new Map<string, KeyObject>() };
  const age = Date.now() - known.askedAt;
  if (age > KEYS_LAST_MS || (!known.keys.has(id) && age > ASK_AGAIN_AFTER_MS)) {
    try {
      const res = await fetch(`${issuer}/cdn-cgi/access/certs`, {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { keys } = (await res.json()) as {
        keys: (JsonWebKey & { kid: string })[];
      };
      known = {
        issuer,
        askedAt: Date.now(),
        keys: new Map(
          keys.map((k) => [k.kid, createPublicKey({ key: k, format: "jwk" })]),
        ),
      };
    } catch (error) {
      // Keep any keys we already have; they stay correct for weeks.
      console.error(
        "Cloudflare Access: could not get the public keys:",
        error instanceof Error ? error.message : "unknown reason",
      );
    }
  }
  return known.keys.get(id) ?? null;
}

export async function passedAccessGate(): Promise<boolean> {
  const team = (process.env.CF_ACCESS_TEAM_DOMAIN ?? "").trim();
  const audience = (process.env.CF_ACCESS_AUD ?? "").trim();
  if (!team && !audience) return true;
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team) || !audience) {
    console.error(
      "Cloudflare Access: CF_ACCESS_TEAM_DOMAIN or CF_ACCESS_AUD is missing or wrong, so the admin stays shut",
    );
    return false;
  }

  const proof = (await headers()).get(PROOF_HEADER);
  if (!proof) return false;
  try {
    const issuer = `https://${team}`;
    const id = jwt.decode(proof, { complete: true })?.header.kid;
    const key = id ? await publicKey(issuer, id) : null;
    if (!key) throw new Error("signed with an unknown key");
    jwt.verify(proof, key, { algorithms: ["RS256"], issuer, audience });
    return true;
  } catch (error) {
    // Only the kind of failure: the note itself holds an email address.
    console.error(
      "Cloudflare Access: refused a request:",
      error instanceof Error ? error.message.split(". ")[0] : "unknown reason",
    );
    return false;
  }
}
