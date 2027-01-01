import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { database } from "./repo";
import { mongoReviewRepo as reviews, mongoYearRepo as years } from "./review-repo";

const live = !!process.env.MONGODB_URI && process.env.MONGODB_DB === "yearinreview-test";
const YEAR = 1902; // Not another test file's year: the files run at the same time.
const clear = async () => void (await (await database()).collection<{ _id: number }>("reviews").deleteOne({ _id: YEAR }));
const listed = async () => (await years.list()).filter(({ year }) => year === YEAR);

describe.runIf(live)("mongoYearRepo", () => {
  beforeAll(clear, 30_000);
  afterAll(clear);

  it("starts a year once, and never changes one that exists", async () => {
    expect(await listed()).toEqual([]);
    await Promise.all([years.start(YEAR), years.start(YEAR)]);
    expect(await listed()).toEqual([{ year: YEAR, revealed: false }]);

    await reviews.setReady(YEAR, "a@x.com", true);
    expect(await reviews.reveal(YEAR, ["a@x.com"])).toBe(true);
    const before = await reviews.get(YEAR);
    await years.start(YEAR);
    expect(await reviews.get(YEAR)).toEqual(before);
    expect(await listed()).toEqual([{ year: YEAR, revealed: true }]);

    const all = (await years.list()).map(({ year }) => year);
    expect(all).toEqual([...all].sort((a, b) => b - a));
  }, 30_000);
});
