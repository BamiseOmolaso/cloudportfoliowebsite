/** @jest-environment node */
import { generateKeyPairSync } from "crypto";
import * as jwt from "jsonwebtoken";

let header: string | null = null;
jest.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) => (name === "cf-access-jwt-assertion" ? header : null),
  }),
}));

const TEAM = "example-team.cloudflareaccess.com";
const AUD = "a".repeat(64);
const pair = () => generateKeyPairSync("rsa", { modulusLength: 2048 });
const cloudflare = pair();
const stranger = pair();
const note = (over: jwt.SignOptions = {}, key = cloudflare.privateKey) =>
  jwt.sign({ email: "me@example.com" }, key, {
    algorithm: "RS256",
    keyid: "k1",
    issuer: `https://${TEAM}`,
    audience: AUD,
    expiresIn: "5m",
    ...over,
  });

const fetchMock = jest.fn();
let passed: () => Promise<boolean>;
let log: jest.SpyInstance;

beforeEach(async () => {
  jest.resetModules();
  process.env.CF_ACCESS_TEAM_DOMAIN = TEAM;
  process.env.CF_ACCESS_AUD = AUD;
  header = null;
  fetchMock.mockReset().mockResolvedValue({
    ok: true,
    json: async () => ({
      keys: [{ ...cloudflare.publicKey.export({ format: "jwk" }), kid: "k1" }],
    }),
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  log = jest.spyOn(console, "error").mockImplementation(() => undefined);
  ({ passedAccessGate: passed } = await import("@/lib/access-gate"));
});
afterEach(() => {
  log.mockRestore();
  delete process.env.CF_ACCESS_TEAM_DOMAIN;
  delete process.env.CF_ACCESS_AUD;
});

describe("passedAccessGate", () => {
  it("lets a genuine note through, and asks for the keys only once", async () => {
    header = note();
    expect(await passed()).toBe(true);
    expect(await passed()).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `https://${TEAM}/cdn-cgi/access/certs`,
    );
  });

  it("refuses a request with no note", async () => {
    expect(await passed()).toBe(false);
  });

  it.each([
    ["signed by someone else", () => note({}, stranger.privateKey)],
    ["made for another application", () => note({ audience: "b".repeat(64) })],
    ["from another team", () => note({ issuer: "https://x.example" })],
    ["out of date", () => note({ expiresIn: -10 })],
    [
      "not signed",
      () => jwt.sign({ aud: AUD }, "", { algorithm: "none", keyid: "k1" }),
    ],
    ["not a note at all", () => "rubbish"],
  ])("refuses a note %s", async (_what, make) => {
    header = make();
    expect(await passed()).toBe(false);
    expect(JSON.stringify(log.mock.calls)).not.toContain("me@example.com");
  });

  it("does not ask Cloudflare again and again for made-up keys", async () => {
    header = note({ keyid: "made-up" });
    for (let i = 0; i < 5; i++) expect(await passed()).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("stays shut when Cloudflare cannot be reached and no key is known", async () => {
    fetchMock.mockRejectedValue(new Error("no network"));
    header = note();
    expect(await passed()).toBe(false);
  });

  it("is off when both settings are blank, and shut when only one is set", async () => {
    delete process.env.CF_ACCESS_AUD;
    expect(await passed()).toBe(false);
    delete process.env.CF_ACCESS_TEAM_DOMAIN;
    expect(await passed()).toBe(true);
  });
});
