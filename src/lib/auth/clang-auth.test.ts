import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { isSameOrigin, loginUrl, parseContributors, resolveToken, type AuthSettings } from "./clang-auth";

const settings: AuthSettings = {
  authBaseUrl: "https://auth.test",
  appSlug: "yearinreview",
  contributors: ["one@example.com", "two@example.com"],
};

let privateKey: CryptoKey;
let strangerKey: CryptoKey;
let keys: JWTVerifyGetKey;

beforeAll(async () => {
  const pair = await generateKeyPair("ES256");
  privateKey = pair.privateKey;
  strangerKey = (await generateKeyPair("ES256")).privateKey;
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: "k", alg: "ES256" }] });
});

interface Options {
  email?: string;
  name?: string;
  apps?: Record<string, string[]>;
  issuer?: string;
  expires?: string | number;
  key?: CryptoKey;
}

function sign(o: Options = {}) {
  return new SignJWT({ email: o.email ?? "One@Example.com", name: o.name ?? "One", apps: o.apps ?? { yearinreview: [] } })
    .setProtectedHeader({ alg: "ES256", kid: "k" })
    .setSubject("user-1")
    .setIssuer(o.issuer ?? settings.authBaseUrl)
    .setExpirationTime(o.expires ?? "15m")
    .sign(o.key ?? privateKey);
}

const status = async (o?: Options) => (await resolveToken(await sign(o), settings, keys)).status;

describe("resolveToken", () => {
  it("accepts a contributor, ignoring email case", async () => {
    expect(await resolveToken(await sign(), settings, keys)).toEqual({
      status: "ok",
      identity: { email: "one@example.com", name: "One" },
    });
  });

  it("falls back to the email when there is no name", async () => {
    expect(await resolveToken(await sign({ name: " " }), settings, keys)).toMatchObject({ identity: { name: "one" } });
  });

  it("treats a missing, malformed, expired or forged token as signed out", async () => {
    expect((await resolveToken(undefined, settings, keys)).status).toBe("anonymous");
    expect((await resolveToken("not.a.jwt", settings, keys)).status).toBe("anonymous");
    expect(await status({ expires: Math.floor(Date.now() / 1000) - 120 })).toBe("anonymous");
    expect(await status({ issuer: "https://evil.test" })).toBe("anonymous");
    expect(await status({ key: strangerKey })).toBe("anonymous");
  });

  it("refuses a user whose grant is for another app", async () => {
    expect(await status({ apps: { photos: ["admin"] } })).toBe("forbidden");
  });

  it("refuses a user with a grant who isn't a contributor", async () => {
    expect(await status({ email: "three@example.com" })).toBe("forbidden");
  });
});

describe("helpers", () => {
  it("parses contributor emails", () => {
    expect(parseContributors(" A@x.com, b@x.com ,")).toEqual(["a@x.com", "b@x.com"]);
    expect(parseContributors(undefined)).toEqual([]);
  });

  it("encodes the return address", () => {
    expect(loginUrl("https://app.test/show?x=1", "https://auth.test")).toBe(
      "https://auth.test/login?redirect_uri=https%3A%2F%2Fapp.test%2Fshow%3Fx%3D1",
    );
  });

  it("allows writes only from this app", () => {
    const app = "https://app.test";
    expect(isSameOrigin(app, null, app)).toBe(true);
    expect(isSameOrigin(null, `${app}/show`, app)).toBe(true);
    expect(isSameOrigin("https://sibling.test", `${app}/`, app)).toBe(false);
    expect(isSameOrigin("null", `${app}/`, app)).toBe(false);
    expect(isSameOrigin(null, null, app)).toBe(false);
  });
});
