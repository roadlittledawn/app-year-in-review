import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { database } from "./repo";
import { mongoFamilyLinkRepo as links, mongoReviewRepo as reviews, mongoYearRepo as years } from "./review-repo";

const live = !!process.env.MONGODB_URI && process.env.MONGODB_DB === "yearinreview-test";
const YEAR = 1901; // Not the review tests' year: the files run at the same time.
const clear = async () => void (await (await database()).collection<{ _id: number }>("reviews").deleteOne({ _id: YEAR }));
const listed = async () => (await links.list()).find((link) => link.year === YEAR);

describe.runIf(live)("mongoFamilyLinkRepo", () => {
  beforeAll(clear, 30_000);
  afterAll(clear);

  it("has no link before the reveal, and one at a time after it", async () => {
    expect(await links.create(YEAR, "early")).toBeNull();
    await years.start(YEAR);
    await reviews.setReady(YEAR, "a@x.com", true);
    expect(await links.create(YEAR, "early")).toBeNull();
    expect(await links.set(YEAR, "early")).toBe(false);
    expect(await listed()).toBeUndefined();

    expect(await reviews.reveal(YEAR, ["a@x.com"])).toBe(true);
    expect(await listed()).toEqual({ year: YEAR, token: null });
    const [one, two] = await Promise.all([links.create(YEAR, "one"), links.create(YEAR, "two")]);
    expect(one).toBe(two);
    expect(["one", "two"]).toContain(one);
    expect(await listed()).toEqual({ year: YEAR, token: one });

    expect(await links.set(YEAR, "three")).toBe(true);
    expect(await links.findYear("three")).toBe(YEAR);
    expect(await links.findYear(one!)).toBeNull();
    expect(await links.create(YEAR, "four")).toBe("three");
    expect(await links.set(YEAR, null)).toBe(true);
    expect(await links.findYear("three")).toBeNull();
    expect(await listed()).toEqual({ year: YEAR, token: null });
    expect(await links.create(YEAR, "five")).toBe("five");
  }, 30_000);
});
