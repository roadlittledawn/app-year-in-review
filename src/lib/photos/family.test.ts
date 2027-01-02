import { beforeEach, describe, expect, it } from "vitest";
import { createFamilyLink, getFamilyShow, listFamilyLinks, replaceFamilyLink, turnOffFamilyLink } from "./family";
import { BadRequest, type Services } from "./service";
import type { PhotoRecord } from "./types";

let links: Map<number, string | null>;
let s: Services;
let photos: PhotoRecord[];

beforeEach(() => {
  links = new Map([[2026, null]]); // Revealed years only, as in the database.
  photos = [];
  s = {
    repo: { listAll: async (year: number) => photos.filter((p) => p.year === year) },
    storage: { viewUrl: async (year: number, id: string, file: string) => `get:${year}/${id}/${file}` },
    familyLinks: {
      list: async () => [...links].map(([year, token]) => ({ year, token })),
      create: async (year, token) => {
        if (!links.has(year)) return null;
        links.set(year, links.get(year) ?? token);
        return links.get(year) ?? null;
      },
      set: async (year, token) => links.has(year) && !!links.set(year, token),
      findYear: async (token) => [...links].find(([, saved]) => saved === token)?.[0] ?? null,
    },
  } as Partial<Services> as Services;
});

describe("the family link", () => {
  it("is long and random, and creating it again keeps it", async () => {
    const first = await createFamilyLink(s, "2026");
    expect(first).toEqual({ year: 2026, token: expect.stringMatching(/^[\w-]{43}$/) });
    expect(await createFamilyLink(s, "2026")).toEqual(first);
    expect(await listFamilyLinks(s)).toEqual({ links: [first] });
  });

  it("changes when replaced, and is gone when turned off", async () => {
    const first = await createFamilyLink(s, "2026");
    const second = await replaceFamilyLink(s, "2026");
    expect(second.token).toMatch(/^[\w-]{43}$/);
    expect(second.token).not.toBe(first.token);
    expect(links.get(2026)).toBe(second.token);
    expect(await turnOffFamilyLink(s, "2026")).toEqual({ year: 2026, token: null });
    expect(links.get(2026)).toBeNull();
    expect((await createFamilyLink(s, "2026")).token).not.toBe(second.token);
  });

  it("is refused before the reveal, and for anything that isn't a year", async () => {
    for (const action of [createFamilyLink, replaceFamilyLink, turnOffFamilyLink]) {
      await expect(action(s, "2027")).rejects.toThrow("hasn't started");
      for (const bad of ["", "26", "20260", "2026x", "-2026", "2e33"]) {
        await expect(action(s, bad)).rejects.toBeInstanceOf(BadRequest);
      }
    }
    expect([...links.keys()]).toEqual([2026]);
  });
});

describe("watching with the link", () => {
  const photo = (change: Partial<PhotoRecord> = {}): PhotoRecord => ({
    _id: "a", year: 2026, ownerEmail: "me@example.com", fingerprint: "IMG_1", takenAt: "2026-07-04T18:22:10",
    caption: "Lake", place: "Portland, Oregon", lat: 45.5, lng: -122.6, createdAt: new Date(), ...change,
  });

  it("sends exactly what the slideshow needs, from both people", async () => {
    photos = [photo({ hasClip: true }), photo({ _id: "b", ownerEmail: "other@example.com", hasClip: true, playClip: false }), photo({ _id: "c", hasClip: true, videoSeconds: 6.5, fileId: "c2", pendingFileId: "c3" })];
    const { token } = await createFamilyLink(s, "2026");
    const details = { takenAt: "2026-07-04T18:22:10", caption: "Lake", place: "Portland, Oregon" };
    expect(JSON.parse(JSON.stringify(await getFamilyShow(s, token!)))).toStrictEqual({
      year: 2026,
      slides: [
        { id: "a", ...details, urls: { medium: "get:2026/a/medium", clip: "get:2026/a/clip" } },
        { id: "b", ...details, urls: { medium: "get:2026/b/medium" } },
        { id: "c", ...details, videoSeconds: 6.5, urls: { medium: "get:2026/c2/medium", clip: "get:2026/c2/clip" } },
      ],
    });
  });

  it("opens the link's own year", async () => {
    links.set(2027, null);
    photos = [photo(), photo({ _id: "new", year: 2027 })];
    const old = await createFamilyLink(s, "2026");
    await createFamilyLink(s, "2027");
    expect(await getFamilyShow(s, old.token!)).toMatchObject({ year: 2026, slides: [{ id: "a" }] });
  });

  it("finds nothing for a wrong, replaced or turned-off link", async () => {
    const first = (await createFamilyLink(s, "2026")).token!;
    const second = (await replaceFamilyLink(s, "2026")).token!;
    expect(await getFamilyShow(s, first)).toBeNull();
    expect(await getFamilyShow(s, second)).not.toBeNull();
    await turnOffFamilyLink(s, "2026");
    for (const bad of [second, "", "null", "x".repeat(43), `${second}x`, "$ne"]) expect(await getFamilyShow(s, bad)).toBeNull();
  });
});
