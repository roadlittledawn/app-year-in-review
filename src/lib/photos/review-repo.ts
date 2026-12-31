import { MongoServerError } from "mongodb";
import { database } from "./repo";
import type { ReviewRepo } from "./service";

interface ReviewRecord {
  _id: number; // The year.
  ready: string[];
  revealedAt: Date | null;
}

const reviews = async () => (await database()).collection<ReviewRecord>("reviews");

export const mongoReviewRepo: ReviewRepo = {
  async get(year) {
    const review = await (await reviews()).findOne({ _id: year });
    return { ready: review?.ready ?? [], revealedAt: review?.revealedAt ?? null };
  },
  async setReady(year, email, ready) {
    const collection = await reviews();
    try {
      await collection.updateOne({ _id: year }, { $setOnInsert: { ready: [], revealedAt: null } }, { upsert: true });
    } catch (error) {
      // Both people pressed it first at the same moment. The record exists, which is all this needs.
      if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
    }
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
