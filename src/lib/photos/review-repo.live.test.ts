import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { database } from "./repo";
import { mongoReviewRepo as repo, mongoYearRepo as years } from "./review-repo";

const live = !!process.env.MONGODB_URI && process.env.MONGODB_DB === "yearinreview-test";
const YEAR = 1900;
const clear = async () => void (await (await database()).collection<{ _id: number }>("reviews").deleteOne({ _id: YEAR }));

describe.runIf(live)("mongoReviewRepo", () => {
  beforeAll(clear, 30_000);
  afterAll(clear);

  it("reveals only when both are ready, and then never changes back", async () => {
    const both = ["a@x.com", "b@x.com"];
    expect(await repo.get(YEAR)).toEqual({ ready: [], revealedAt: null });
    expect(await repo.reveal(YEAR, both)).toBe(false);
    expect(await repo.setReady(YEAR, "a@x.com", true)).toBe(false); // Being ready never starts a year.
    await years.start(YEAR);
    expect(await Promise.all(both.map((email) => repo.setReady(YEAR, email, true)))).toEqual([true, true]);
    expect(await repo.setReady(YEAR, "a@x.com", false)).toBe(true);
    expect(await repo.reveal(YEAR, both)).toBe(false);
    await repo.setReady(YEAR, "a@x.com", true);
    expect(await repo.reveal(YEAR, both)).toBe(true);
    const { revealedAt } = await repo.get(YEAR);
    expect(await repo.setReady(YEAR, "a@x.com", false)).toBe(false);
    expect(await repo.reveal(YEAR, both)).toBe(true);
    expect(await repo.get(YEAR)).toEqual({ ready: expect.arrayContaining(both), revealedAt });
  }, 30_000);
});
