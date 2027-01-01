import { MongoServerError } from "mongodb";
import type { FamilyLinkRepo } from "./family";
import { database } from "./repo";
import type { ReviewRepo } from "./service";
import type { YearRepo } from "./years";

interface ReviewRecord {
  _id: number; // The year.
  ready: string[];
  revealedAt: Date | null;
  /** Missing until a family link is first created. Null once it's turned off. */
  familyToken?: string | null;
}

const reviews = async () => (await database()).collection<ReviewRecord>("reviews");

/** Creates a year's record. One that already exists is left as it is. */
async function createReview(year: number): Promise<void> {
  try {
    await (await reviews()).updateOne({ _id: year }, { $setOnInsert: { ready: [], revealedAt: null } }, { upsert: true });
  } catch (error) {
    // Both people did this at the same moment. The record exists, which is all this needs.
    if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
  }
}

/** A year has been started once it has a review record. */
export const mongoYearRepo: YearRepo = {
  async list() {
    const found = await (await reviews()).find().sort({ _id: -1 }).toArray();
    return found.map(({ _id: year, revealedAt }) => ({ year, revealed: revealedAt !== null }));
  },
  start: createReview,
};

export const mongoReviewRepo: ReviewRepo = {
  async get(year) {
    const review = await (await reviews()).findOne({ _id: year });
    return { ready: review?.ready ?? [], revealedAt: review?.revealedAt ?? null };
  },
  async setReady(year, email, ready) {
    await createReview(year);
    const collection = await reviews();
    const change = ready ? { $addToSet: { ready: email } } : { $pull: { ready: email } };
    return (await collection.updateOne({ _id: year, revealedAt: null }, change)).matchedCount === 1;
  },
  async reveal(year, everyone) {
    const collection = await reviews();
    // Checked and set in one step, so nobody can become un-ready in between.
    const started = await collection.updateOne(
      { _id: year, revealedAt: null, ready: { $all: everyone } },
      { $set: { revealedAt: new Date() } },
    );
    if (started.matchedCount === 1) return true;
    return (await collection.countDocuments({ _id: year, revealedAt: { $ne: null } })) === 1;
  },
};

const revealed = { revealedAt: { $ne: null } };

export const mongoFamilyLinkRepo: FamilyLinkRepo = {
  async list() {
    const found = await (await reviews()).find(revealed).sort({ _id: -1 }).toArray();
    return found.map(({ _id: year, familyToken }) => ({ year, token: familyToken ?? null }));
  },
  async create(year, token) {
    // Checked and set in one step, so two people creating at once get the same link.
    const review = await (await reviews()).findOneAndUpdate(
      { _id: year, ...revealed },
      [{ $set: { familyToken: { $ifNull: ["$familyToken", { $literal: token }] } } }],
      { returnDocument: "after" },
    );
    return review?.familyToken ?? null;
  },
  async set(year, familyToken) {
    return (await (await reviews()).updateOne({ _id: year, ...revealed }, { $set: { familyToken } })).matchedCount === 1;
  },
  async findYear(familyToken) {
    return (await (await reviews()).findOne({ familyToken, ...revealed }))?._id ?? null;
  },
};
