import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getPreview } from "@/app/api/years/[year]/preview/route";
import { GET as getReview } from "@/app/api/years/[year]/review/route";
import { GET as getShow } from "@/app/api/years/[year]/show/route";
import { POST as presign } from "@/app/api/years/[year]/photos/presign/route";
import { getAuthState } from "@/lib/auth/current-user";
import { mongoPhotoRepo } from "./repo";

vi.mock("@/lib/auth/current-user", () => ({ getAuthState: vi.fn() }));
vi.mock("./storage", () => ({ s3Storage: { uploadUrl: async (year: number) => `put:${year}`, viewUrl: async () => "get" } }));
vi.mock("./repo", () => ({
  mongoPhotoRepo: { listAll: async () => [], listByOwner: vi.fn(async () => []), countByOthers: async () => 0, hasFingerprint: async () => false },
}));
vi.mock("./review-repo", () => ({
  mongoFamilyLinkRepo: {},
  mongoReviewRepo: { get: async (year: number) => ({ ready: [], revealedAt: year === 2026 ? new Date() : null }) },
  mongoYearRepo: { list: async () => [{ year: 2027, revealed: false }, { year: 2026, revealed: true }] },
}));

const request = (body?: object) =>
  new Request("https://x.example", body && { method: "POST", body: JSON.stringify(body) });
const at = (year: string) => ({ params: Promise.resolve({ year }) });

describe("addresses with a year", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_BASE_URL", "https://auth.example.com");
    vi.stubEnv("AUTH_APP_SLUG", "yearinreview");
    vi.stubEnv("CONTRIBUTOR_EMAILS", "me@example.com,other@example.com");
    vi.mocked(getAuthState).mockResolvedValue({ status: "ok", identity: { email: "me@example.com", name: "Me" } } as Awaited<ReturnType<typeof getAuthState>>);
    return () => vi.unstubAllEnvs();
  });

  it("answer for the year they name", async () => {
    expect(await (await getReview(request(), at("2027"))).json()).toMatchObject({ year: 2027, revealed: false });
    expect(await (await getShow(request(), at("2026"))).json()).toEqual({ year: 2026, slides: [] });
    expect(await (await presign(request({ fingerprint: "a", year: 2026 }), at("2027"))).json()).toMatchObject({ urls: { thumb: "put:2027" } });
  });

  it("refuse a show that hasn't started, and years that haven't been started", async () => {
    expect((await getShow(request(), at("2027"))).status).toBe(403);
    for (const year of ["2025", "2028", "nope"]) {
      expect((await getReview(request(), at(year))).status, year).toBe(404);
      expect((await presign(request({ fingerprint: "a" }), at(year))).status, year).toBe(404);
    }
  });

  it("preview only for the person signed in, whoever the request names", async () => {
    const asOther = new Request("https://x.example/?email=other@example.com&owner=other@example.com", { headers: { "x-email": "other@example.com" } });
    vi.mocked(mongoPhotoRepo.listByOwner).mockClear();
    expect(await (await getPreview(asOther, at("2027"))).json()).toEqual({ year: 2027, slides: [] });
    expect(vi.mocked(mongoPhotoRepo.listByOwner).mock.calls).toEqual([[2027, "me@example.com"]]);
    expect((await getPreview(request(), at("2028"))).status).toBe(404);
  });

  it("refuse adding to a started show until it's confirmed", async () => {
    expect((await presign(request({ fingerprint: "a" }), at("2026"))).status).toBe(409);
    expect((await presign(request({ fingerprint: "a", addToStartedShow: true }), at("2026"))).status).toBe(200);
  });

  it("check who's asking before anything else", async () => {
    vi.mocked(getAuthState).mockResolvedValue({ status: "anonymous" } as Awaited<ReturnType<typeof getAuthState>>);
    expect((await getReview(request(), at("1999"))).status).toBe(401);
    expect((await getPreview(request(), at("2027"))).status).toBe(401);
  });
});
