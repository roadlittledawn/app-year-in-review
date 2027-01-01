import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import proxy from "./proxy";

const APP = "https://yearinreview.example.com";
const visit = (path: string, method = "GET") =>
  proxy(new NextRequest(`${APP}${path}`, { method, headers: { host: "yearinreview.example.com", origin: APP } }));
const passes = async (path: string, method?: string) => (await visit(path, method)).headers.get("x-middleware-next") === "1";

describe("the gate, signed out", () => {
  beforeAll(() => {
    vi.stubEnv("AUTH_BASE_URL", "https://auth.example.com");
    vi.stubEnv("AUTH_APP_SLUG", "yearinreview");
    vi.stubEnv("CONTRIBUTOR_EMAILS", "me@example.com");
    return () => vi.unstubAllEnvs();
  });

  it("lets a family link be read", async () => {
    expect(await passes("/family/abc")).toBe(true);
    expect(await passes("/family/abc", "HEAD")).toBe(true);
  });

  it("lets nothing else through", async () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"]) expect(await passes("/family/abc", method), method).toBe(false);
    for (const path of ["/", "/2026", "/2026/show", "/2026/preview", "/show", "/family", "/family/", "/family/abc/more", "/familyx/abc", "/x/family/abc", "/family/../show", "/api/family/abc"]) {
      expect(await passes(path), path).toBe(false);
    }
    for (const path of ["/api/years/2026/show", "/api/years/2026/review", "/api/years/2026/preview", "/api/years/2026/photos/presign", "/api/years/2026/photos/check", "/api/family-links", "/api/family-links/2026", "/api/years"]) {
      expect((await visit(path)).status, path).toBe(401);
    }
  });

  it("sends a signed-out visitor to sign in", async () => {
    expect((await visit("/show")).headers.get("location")).toBe(`https://auth.example.com/login?redirect_uri=${encodeURIComponent(`${APP}/show`)}`);
  });
});
