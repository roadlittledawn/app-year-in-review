import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

/**
 * Verification of clang-auth access tokens (the `ca_access` cookie), adapted
 * from clang-photo-manager. Tokens are checked locally against the auth
 * service's public JWKS. No Next.js imports, so tests can use it directly.
 */

export const ACCESS_COOKIE = "ca_access";

export interface Identity {
  email: string;
  name: string;
}

/**
 * - `anonymous`: no token, or an invalid or expired one. Send to sign-in.
 * - `forbidden`: signed in, but not a contributor. Never redirect: it would loop.
 */
export type AuthState =
  | { status: "ok"; identity: Identity }
  | { status: "anonymous" }
  | { status: "forbidden" };

export interface AuthSettings {
  authBaseUrl: string;
  appSlug: string;
  contributors: string[];
}

export function parseContributors(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function authSettings(): AuthSettings {
  const authBaseUrl = process.env.AUTH_BASE_URL;
  const appSlug = process.env.AUTH_APP_SLUG;
  const contributors = parseContributors(process.env.CONTRIBUTOR_EMAILS);
  if (!authBaseUrl || !appSlug || contributors.length === 0) {
    throw new Error("AUTH_BASE_URL, AUTH_APP_SLUG and CONTRIBUTOR_EMAILS must be set");
  }
  return { authBaseUrl: authBaseUrl.replace(/\/$/, ""), appSlug, contributors };
}

let jwks: JWTVerifyGetKey | undefined;

/** Turn a raw cookie value (or its absence) into this app's auth state. */
export async function resolveToken(
  token: string | undefined,
  settings: AuthSettings = authSettings(),
  keys?: JWTVerifyGetKey,
): Promise<AuthState> {
  if (!token) return { status: "anonymous" };
  const keySet =
    keys ?? (jwks ??= createRemoteJWKSet(new URL(`${settings.authBaseUrl}/.well-known/jwks.json`)));

  let payload;
  try {
    ({ payload } = await jwtVerify(token, keySet, {
      issuer: settings.authBaseUrl,
      algorithms: ["ES256"],
      clockTolerance: 30,
      requiredClaims: ["sub", "exp"],
    }));
  } catch {
    return { status: "anonymous" };
  }

  if (typeof payload.email !== "string") return { status: "anonymous" };
  const email = payload.email.toLowerCase();
  const apps = payload.apps as Record<string, unknown> | null | undefined;
  if (!Array.isArray(apps?.[settings.appSlug]) || !settings.contributors.includes(email)) {
    return { status: "forbidden" };
  }
  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  return { status: "ok", identity: { email, name: name || email.split("@")[0] } };
}

/** The auth service's sign-in page, returning to `returnTo` afterwards. */
export function loginUrl(returnTo: string, authBaseUrl: string): string {
  return `${authBaseUrl}/login?redirect_uri=${encodeURIComponent(returnTo)}`;
}

function originOf(value: string | null): string | null {
  try {
    return value ? new URL(value).origin : null;
  } catch {
    return null;
  }
}

/** Forged-request check for writes. The cookie is shared by sibling subdomains, so SameSite isn't enough. */
export function isSameOrigin(origin: string | null, referer: string | null, appOrigin: string): boolean {
  const source = origin === null ? originOf(referer) : originOf(origin);
  return source !== null && source === appOrigin;
}
