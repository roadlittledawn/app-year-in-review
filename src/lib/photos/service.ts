import type { MyPhoto, PhotoRecord, PhotoSize, PresignResponse, ReviewResponse } from "./types";
import { SIZES } from "./types";

export interface PhotoRepo {
  listByOwner(year: number, ownerEmail: string): Promise<PhotoRecord[]>;
  countByOthers(year: number, ownerEmail: string): Promise<number>;
  hasFingerprint(year: number, ownerEmail: string, fingerprint: string): Promise<boolean>;
  /** False when the id or the owner's fingerprint already exists. */
  insert(photo: PhotoRecord): Promise<boolean>;
}

export interface PhotoStorage {
  uploadUrl(year: number, id: string, size: PhotoSize): Promise<string>;
  viewUrl(year: number, id: string, size: PhotoSize): Promise<string>;
  exists(year: number, id: string, size: PhotoSize): Promise<boolean>;
}

export interface Services {
  year: number;
  repo: PhotoRepo;
  storage: PhotoStorage;
  /** Town and region, or null when unknown. */
  findPlace(lat: number, lng: number): Promise<string | null>;
}

/** A mistake in the request, safe to show. */
export class BadRequest extends Error {}

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;

function optionalText(value: unknown, name: string, max: number): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || value.length > max) throw new BadRequest(`${name} isn't valid`);
  return value.trim() || null;
}

export function parseTakenAt(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" && DATE.test(value)) {
    const date = new Date(`${value}Z`);
    // Rejects dates that roll over, such as February 30.
    if (!Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)) return value;
  }
  throw new BadRequest("takenAt isn't valid");
}

function parseLocation(lat: unknown, lng: unknown): { lat: number; lng: number } | null {
  if ((lat ?? null) === null && (lng ?? null) === null) return null;
  if (typeof lat !== "number" || typeof lng !== "number" || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) {
    throw new BadRequest("location isn't valid");
  }
  return { lat, lng };
}

function fields(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new BadRequest("Expected an object");
  return body as Record<string, unknown>;
}

function parseFingerprint(value: unknown): string {
  if (typeof value !== "string" || !value || value.length > 300) throw new BadRequest("fingerprint isn't valid");
  return value;
}

async function toMyPhoto(s: Services, photo: PhotoRecord): Promise<MyPhoto> {
  const [thumbUrl, mediumUrl] = await Promise.all([
    s.storage.viewUrl(photo.year, photo._id, "thumb"),
    s.storage.viewUrl(photo.year, photo._id, "medium"),
  ]);
  const { _id: id, takenAt, caption, place } = photo;
  return { id, takenAt, caption, place, thumbUrl, mediumUrl };
}

export async function getReview(s: Services, email: string): Promise<ReviewResponse> {
  const [mine, otherCount] = await Promise.all([s.repo.listByOwner(s.year, email), s.repo.countByOthers(s.year, email)]);
  return { year: s.year, photos: await Promise.all(mine.map((photo) => toMyPhoto(s, photo))), otherCount };
}

/** Upload addresses for one new photo. */
export async function presign(s: Services, email: string, body: unknown): Promise<PresignResponse> {
  const fingerprint = parseFingerprint(fields(body).fingerprint);
  if (await s.repo.hasFingerprint(s.year, email, fingerprint)) return { duplicate: true };
  const id = crypto.randomUUID();
  const urls = await Promise.all(SIZES.map(async (size) => [size, await s.storage.uploadUrl(s.year, id, size)] as const));
  return { duplicate: false, id, urls: Object.fromEntries(urls) as Record<PhotoSize, string> };
}

/** Saves a photo's details once its files have arrived. Null when it's already saved. */
export async function savePhoto(s: Services, email: string, body: unknown): Promise<MyPhoto | null> {
  const input = fields(body);
  if (typeof input.id !== "string" || !ID.test(input.id)) throw new BadRequest("id isn't valid");
  const id = input.id;
  const fingerprint = parseFingerprint(input.fingerprint);
  const takenAt = parseTakenAt(input.takenAt);
  const caption = optionalText(input.caption, "caption", 500);
  const typedPlace = optionalText(input.place, "place", 200);
  const location = parseLocation(input.lat, input.lng);

  const arrived = await Promise.all(SIZES.map((size) => s.storage.exists(s.year, id, size)));
  if (arrived.includes(false)) throw new BadRequest("The photo hasn't finished uploading");

  const photo: PhotoRecord = {
    _id: id,
    year: s.year,
    ownerEmail: email,
    fingerprint,
    takenAt,
    caption,
    place: typedPlace ?? (location ? await s.findPlace(location.lat, location.lng) : null),
    lat: location?.lat ?? null,
    lng: location?.lng ?? null,
    createdAt: new Date(),
  };
  return (await s.repo.insert(photo)) ? toMyPhoto(s, photo) : null;
}
