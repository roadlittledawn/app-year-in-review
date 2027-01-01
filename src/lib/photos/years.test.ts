import { beforeEach, describe, expect, it } from "vitest";
import { BadRequest, NotFound } from "./service";
import type { YearSummary } from "./types";
import { listYears, requireYear, startYear, type YearRepo } from "./years";

const NOW = new Date("2027-01-01T20:00:00Z");
let started: YearSummary[];
let s: { years: YearRepo };

beforeEach(() => {
  started = [{ year: 2026, revealed: true }];
  s = {
    years: {
      list: async () => [...started],
      start: async (year) => void started.unshift({ year, revealed: false }),
    },
  };
});

describe("starting a year", () => {
  it("offers the current year until it's started", async () => {
    expect(await listYears(s, NOW)).toEqual({ years: [{ year: 2026, revealed: true }], canStart: 2027 });
    const after = { years: [{ year: 2027, revealed: false }, { year: 2026, revealed: true }], canStart: null };
    expect(await startYear(s, { year: 2027 }, NOW)).toEqual(after);
    expect(await listYears(s, NOW)).toEqual(after);
  });

  it("offers the current year when there are none", async () => {
    started = [];
    expect(await listYears(s, NOW)).toEqual({ years: [], canStart: 2027 });
  });

  it("changes nothing when the other person started it first", async () => {
    started.unshift({ year: 2027, revealed: false });
    await startYear(s, { year: 2027 }, NOW);
    expect(started).toHaveLength(2);
  });

  it("refuses every other year", async () => {
    for (const year of [2025, 2028, 2027.5, NaN, "2027", null, undefined]) {
      await expect(startYear(s, { year }, NOW), String(year)).rejects.toThrow(BadRequest);
    }
    for (const body of [null, [], "2027"]) await expect(startYear(s, body, NOW)).rejects.toThrow(BadRequest);
    expect(started).toHaveLength(1);
  });

  it("never offers a year older than the newest", async () => {
    started = [{ year: 2028, revealed: false }];
    expect((await listYears(s, NOW)).canStart).toBeNull();
  });

  it("changes year at midnight Pacific time, not UTC", async () => {
    expect((await listYears(s, new Date("2027-01-01T07:59:59Z"))).canStart).toBeNull();
    expect((await listYears(s, new Date("2027-01-01T08:00:00Z"))).canStart).toBe(2027);
  });
});

describe("the year in an address", () => {
  it("must have been started", async () => {
    expect(await requireYear(s, "2026")).toBe(2026);
    for (const text of ["2027", "1999", "", "26", "02026", "2026x", " 2026", "2.026e3", "show"]) {
      await expect(requireYear(s, text), text).rejects.toBeInstanceOf(NotFound);
    }
  });
});
