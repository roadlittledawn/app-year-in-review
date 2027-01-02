import { MongoClient, MongoServerError, type Collection, type Db } from "mongodb";
import { env } from "@/lib/env";
import type { PhotoRepo } from "./service";
import type { PhotoRecord } from "./types";

// Kept between requests, so a warm function reuses its connection.
let connection: Promise<Db> | undefined;

async function connect(): Promise<Db> {
  const client = new MongoClient(env("MONGODB_URI"), { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 });
  await client.connect();
  const db = client.db(env("MONGODB_DB"));
  await db.collection("photos").createIndex({ year: 1, ownerEmail: 1, fingerprint: 1 }, { unique: true });
  return db;
}

export function database(): Promise<Db> {
  connection ??= connect().catch((error) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

const photos = async (): Promise<Collection<PhotoRecord>> => (await database()).collection<PhotoRecord>("photos");

export const mongoPhotoRepo: PhotoRepo = {
  async listAll(year) {
    return (await photos()).find({ year }).sort({ takenAt: 1, _id: 1 }).toArray();
  },
  async listByOwner(year, ownerEmail) {
    return (await photos()).find({ year, ownerEmail }).sort({ takenAt: 1, _id: 1 }).toArray();
  },
  async countByOthers(year, ownerEmail) {
    return (await photos()).countDocuments({ year, ownerEmail: { $ne: ownerEmail } });
  },
  async hasFingerprint(year, ownerEmail, fingerprint) {
    return (await (await photos()).findOne({ year, ownerEmail, fingerprint }, { projection: { _id: 1 } })) !== null;
  },
  async insert(photo) {
    try {
      await (await photos()).insertOne(photo);
      return true;
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) return false;
      throw error;
    }
  },
  async findByFingerprint(year, ownerEmail, fingerprint) {
    return (await photos()).findOne({ year, ownerEmail, fingerprint });
  },
  async markClip(year, ownerEmail, _id) {
    return (await photos()).findOneAndUpdate({ _id, year, ownerEmail }, { $set: { hasClip: true } }, { returnDocument: "after" });
  },
  async update(year, ownerEmail, _id, change) {
    return (await photos()).findOneAndUpdate({ _id, year, ownerEmail }, { $set: change }, { returnDocument: "after" });
  },
  async remove(year, ownerEmail, _id) {
    return (await (await photos()).deleteOne({ _id, year, ownerEmail })).deletedCount === 1;
  },
  async find(year, ownerEmail, _id) {
    return (await photos()).findOne({ _id, year, ownerEmail });
  },
  async setPendingFiles(year, ownerEmail, _id, pendingFileId) {
    await (await photos()).updateOne({ _id, year, ownerEmail }, { $set: { pendingFileId } });
  },
  async usePendingFiles(year, ownerEmail, _id, pendingFileId, videoSeconds) {
    const change = { $set: { fileId: pendingFileId, videoSeconds }, $unset: { pendingFileId: "" as const } };
    return (await photos()).findOneAndUpdate({ _id, year, ownerEmail, pendingFileId }, change, { returnDocument: "after" });
  },
};
