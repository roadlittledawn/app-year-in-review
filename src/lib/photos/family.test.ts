import { beforeEach, describe, expect, it } from "vitest";
import { createFamilyLink, listFamilyLinks, replaceFamilyLink, turnOffFamilyLink } from "./family";
import { BadRequest, type Services } from "./service";

let links: Map<number, string | null>;
let s: Services;

beforeEach(() => {
  links = new Map([[2026, null]]); // Revealed years only, as in the database.
  s = {
    familyLinks: {
      list: async () => [...links].map(([year, token]) => ({ year, token })),
      create: async (year, token) => {
        if (!links.has(year)) return null;
        links.set(year, links.get(year) ?? token);
        return links.get(year) ?? null;
      },
      set: async (year, token) => links.has(year) && !!links.set(year, token),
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
