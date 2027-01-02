import type { FamilyLinkRepo } from "./family";
import type {
  ClipPresignResponse,
  MyPhoto,
  PhotoCheckResponse,
  PhotoChange,
  PhotoFile,
  PhotoRecord,
  PhotoSize,
  PresignResponse,
  TrimPresignResponse,
  ReviewResponse,
  ReviewStatus,
  ShowResponse,
  ShowSlide,
} from "./types";
import { MAX_VIDEO_SECONDS, SIZES } from "./types";
import type { YearRepo } from "./years";

export interface ReviewState {
  ready: string[];
  revealedAt: Date | null;
}

export interface ReviewRepo {
  get(year: number): Promise<ReviewState>;
  /** False once the show has started, when ready can't change any more. Never starts a year. */
  setReady(year: number, email: string, ready: boolean): Promise<boolean>;
  /** Starts the show if everyone is ready at that moment. False when they aren't. */
  reveal(year: number, everyone: string[]): Promise<boolean>;
}

export interface PhotoRepo {
  listAll(year: number): Promise<PhotoRecord[]>;
  listByOwner(year: number, ownerEmail: string): Promise<PhotoRecord[]>;
  countByOthers(year: number, ownerEmail: string): Promise<number>;
  hasFingerprint(year: number, ownerEmail: string, fingerprint: string): Promise<boolean>;
  /** False when the id or the owner's fingerprint already exists. */
  insert(photo: PhotoRecord): Promise<boolean>;
  findByFingerprint(year: number, ownerEmail: string, fingerprint: string): Promise<PhotoRecord | null>;
  markClip(year: number, ownerEmail: string, id: string): Promise<PhotoRecord | null>;
  /** These find a photo only when it belongs to this owner. */
  update(year: number, ownerEmail: string, id: string, change: PhotoChange): Promise<PhotoRecord | null>;
  remove(year: number, ownerEmail: string, id: string): Promise<boolean>;
  find(year: number, ownerEmail: string, id: string): Promise<PhotoRecord | null>;
  /** Notes where a new trim will be uploaded. */
  setPendingFiles(year: number, ownerEmail: string, id: string, pendingFileId: string): Promise<void>;
  /** Switches to the new trim in one step. Null when it's no longer the one being uploaded. */
  usePendingFiles(year: number, ownerEmail: string, id: string, pendingFileId: string, videoSeconds: number): Promise<PhotoRecord | null>;
}

/** Files are kept under an id, which is the photo's own unless it says otherwise. */
export interface PhotoStorage {
  uploadUrl(year: number, id: string, file: PhotoFile): Promise<string>;
  viewUrl(year: number, id: string, file: PhotoFile): Promise<string>;
  exists(year: number, id: string, file: PhotoFile): Promise<boolean>;
  remove(year: number, id: string): Promise<void>;
}

/** What everything needs, whichever year it's for. */
export interface AppServices {
  repo: PhotoRepo;
  reviews: ReviewRepo;
  familyLinks: FamilyLinkRepo;
  years: YearRepo;
  /** The two people. Both must be ready before the show can start. */
  contributors: string[];
  storage: PhotoStorage;
  /** Town and region, or null when unknown. */
  findPlace(lat: number, lng: number): Promise<string | null>;
}

/** The same, for one year. Actions only ever touch this year's photos. */
export interface Services extends AppServices {
  year: number;
}

/** A mistake in the request, safe to show. */
export class BadRequest extends Error {}

/** Also the answer for someone else's photo, so nobody learns that it exists. */
export class NotFound extends Error {}

export class NotRevealed extends Error {}

/** Adding to a show that has already started, without confirming it. */
export class ShowStarted extends Error {}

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

const parseCaption = (value: unknown) => optionalText(value, "caption", 500);
const parsePlace = (value: unknown) => optionalText(value, "place", 200);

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

/** Null for a photo. */
function parseVideoSeconds(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  // To the hundredth, because subtracting two times can leave a tiny bit over.
  const seconds = typeof value === "number" ? Math.round(value * 100) / 100 : NaN;
  if (!(seconds > 0 && seconds <= MAX_VIDEO_SECONDS)) throw new BadRequest(`A video can be up to ${MAX_VIDEO_SECONDS} seconds long`);
  return seconds;
}

/** Where this photo's files are. */
export const filesOf = (photo: PhotoRecord) => photo.fileId ?? photo._id;

/** Whether the show plays this photo's clip. A video always plays. */
export const playsClip = ({ hasClip, playClip, videoSeconds }: PhotoRecord) => !!hasClip && (!!videoSeconds || playClip !== false);

/** Once the show has started, whatever is added appears in it right away, so the request has to say that's intended. */
async function checkAdding(s: Services, body: unknown): Promise<void> {
  if (fields(body).addToStartedShow === true) return;
  if ((await s.reviews.get(s.year)).revealedAt !== null) throw new ShowStarted(`The ${s.year} show has already started`);
}

async function toMyPhoto(s: Services, photo: PhotoRecord): Promise<MyPhoto> {
  const hasClip = photo.hasClip ?? false;
  const [thumbUrl, mediumUrl, clipUrl] = await Promise.all([
    s.storage.viewUrl(photo.year, filesOf(photo), "thumb"),
    s.storage.viewUrl(photo.year, filesOf(photo), "medium"),
    hasClip ? s.storage.viewUrl(photo.year, filesOf(photo), "clip") : null,
  ]);
  const { _id: id, takenAt, caption, place } = photo;
  return { id, takenAt, caption, place, hasClip, playClip: photo.playClip ?? true, videoSeconds: photo.videoSeconds ?? null, clipUrl, thumbUrl, mediumUrl };
}

export async function getReview(s: Services, email: string): Promise<ReviewResponse> {
  const [mine, status] = await Promise.all([s.repo.listByOwner(s.year, email), getStatus(s, email)]);
  return { year: s.year, photos: await Promise.all(mine.map((photo) => toMyPhoto(s, photo))), ...status };
}

export async function getStatus(s: Services, email: string): Promise<ReviewStatus> {
  const [otherCount, state] = await Promise.all([s.repo.countByOthers(s.year, email), s.reviews.get(s.year)]);
  const others = s.contributors.filter((person) => person !== email);
  return {
    otherCount,
    meReady: state.ready.includes(email),
    otherReady: others.length > 0 && others.every((person) => state.ready.includes(person)),
    revealed: state.revealedAt !== null,
  };
}

export async function setReady(s: Services, email: string, body: unknown): Promise<ReviewStatus> {
  const { ready } = fields(body);
  if (typeof ready !== "boolean") throw new BadRequest("ready must be true or false");
  if (!(await s.reviews.setReady(s.year, email, ready))) throw new BadRequest("The show has already started");
  return getStatus(s, email);
}

/** The reveal. There's no way back, because the photos will have been seen. */
export async function startShow(s: Services, email: string): Promise<ReviewStatus> {
  if (s.contributors.length < 2) throw new BadRequest("The show needs two people");
  if (!(await s.reviews.reveal(s.year, s.contributors))) throw new BadRequest("You both need to be ready first");
  return getStatus(s, email);
}

/** A photo as the show plays it. Each field is named, so anything added to a photo later stays private. */
async function toSlide(s: Services, photo: PhotoRecord): Promise<ShowSlide> {
  const { _id: id, year, takenAt, caption, place, videoSeconds } = photo;
  const [medium, large, clip] = await Promise.all([
    s.storage.viewUrl(year, filesOf(photo), "medium"),
    s.storage.viewUrl(year, filesOf(photo), "large"),
    playsClip(photo) ? s.storage.viewUrl(year, filesOf(photo), "clip") : undefined,
  ]);
  return { id, takenAt, caption, place, videoSeconds, urls: { medium, large, clip } };
}

/** Everyone's photos. This is the only place they're combined, and only after the reveal. */
export async function getShow(s: Services): Promise<ShowResponse> {
  if ((await s.reviews.get(s.year)).revealedAt === null) throw new NotRevealed("The show hasn't started yet");
  const photos = await s.repo.listAll(s.year);
  return { year: s.year, slides: await Promise.all(photos.map((photo) => toSlide(s, photo))) };
}

/** The show with only this person's photos, at any time. Says nothing about the other person. */
export async function getPreview(s: Services, email: string): Promise<ShowResponse> {
  const photos = await s.repo.listByOwner(s.year, email);
  return { year: s.year, slides: await Promise.all(photos.map((photo) => toSlide(s, photo))) };
}

const MAX_CHECKED = 5000;

/**
 * Which of these photos are already here, looking only at this person's own. The same photo from a
 * phone and from a Mac is two different files, so the same date and time counts as similar.
 * A photo and a video from the same moment don't.
 */
export async function checkPhotos(s: Services, email: string, body: unknown): Promise<PhotoCheckResponse> {
  const { photos } = fields(body);
  if (!Array.isArray(photos) || photos.length > MAX_CHECKED) throw new BadRequest("photos isn't valid");
  const asked = photos.map(fields).map((photo) => ({
    fingerprint: parseFingerprint(photo.fingerprint),
    takenAt: parseTakenAt(photo.takenAt),
    isVideo: photo.video === true,
  }));
  const mine = await s.repo.listByOwner(s.year, email);
  const files = new Set(mine.map((photo) => photo.fingerprint));
  const moment = (takenAt: string, isVideo: boolean) => `${isVideo ? "video" : "photo"} ${takenAt}`;
  const moments = new Set(mine.flatMap(({ takenAt, videoSeconds }) => (takenAt ? [moment(takenAt, !!videoSeconds)] : [])));
  return {
    results: asked.map(({ fingerprint, takenAt, isVideo }) =>
      files.has(fingerprint) ? "added" : takenAt && moments.has(moment(takenAt, isVideo)) ? "similar" : "new",
    ),
  };
}

/** Upload addresses for one new photo or video. */
export async function presign(s: Services, email: string, body: unknown): Promise<PresignResponse> {
  const fingerprint = parseFingerprint(fields(body).fingerprint);
  if (await s.repo.hasFingerprint(s.year, email, fingerprint)) return { duplicate: true };
  await checkAdding(s, body);
  const id = crypto.randomUUID();
  const files: PhotoFile[] = fields(body).video === true ? [...SIZES, "clip"] : [...SIZES];
  const urls = await Promise.all(files.map(async (file) => [file, await s.storage.uploadUrl(s.year, id, file)] as const));
  return { duplicate: false, id, urls: Object.fromEntries(urls) as Record<PhotoSize, string> & { clip?: string } };
}

/** Saves a photo's or video's details once all its files have arrived. Null when it's already saved. */
export async function savePhoto(s: Services, email: string, body: unknown): Promise<MyPhoto | null> {
  const input = fields(body);
  if (typeof input.id !== "string" || !ID.test(input.id)) throw new BadRequest("id isn't valid");
  const id = input.id;
  const fingerprint = parseFingerprint(input.fingerprint);
  const takenAt = parseTakenAt(input.takenAt);
  const caption = parseCaption(input.caption);
  const typedPlace = parsePlace(input.place);
  const location = parseLocation(input.lat, input.lng);
  const videoSeconds = parseVideoSeconds(input.videoSeconds);

  await checkAdding(s, body);
  const files: PhotoFile[] = videoSeconds ? [...SIZES, "clip"] : [...SIZES];
  const arrived = await Promise.all(files.map((file) => s.storage.exists(s.year, id, file)));
  if (arrived.includes(false)) throw new BadRequest(`The ${videoSeconds ? "video" : "photo"} hasn't finished uploading`);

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
    ...(videoSeconds && { videoSeconds, hasClip: true }),
    createdAt: new Date(),
  };
  return (await s.repo.insert(photo)) ? toMyPhoto(s, photo) : null;
}

/** Where to send a Live Photo's clip. The photo it belongs to is found by its fingerprint. */
export async function presignClip(s: Services, email: string, body: unknown): Promise<ClipPresignResponse> {
  const photo = await s.repo.findByFingerprint(s.year, email, parseFingerprint(fields(body).fingerprint));
  if (!photo) return { status: "no-photo" };
  if (photo.hasClip) return { status: "attached" };
  await checkAdding(s, body);
  return { status: "upload", url: await s.storage.uploadUrl(s.year, photo._id, "clip") };
}

/** Attaches a clip once its file has arrived. */
export async function saveClip(s: Services, email: string, body: unknown): Promise<MyPhoto> {
  await checkAdding(s, body);
  const photo = await s.repo.findByFingerprint(s.year, email, parseFingerprint(fields(body).fingerprint));
  if (!photo) throw new NotFound("Photo not found");
  if (!(await s.storage.exists(s.year, photo._id, "clip"))) throw new BadRequest("The clip hasn't finished uploading");
  const saved = await s.repo.markClip(s.year, email, photo._id);
  if (!saved) throw new NotFound("Photo not found");
  return toMyPhoto(s, saved);
}

/** Changes only the details that were sent. An empty one is cleared. */
export async function editPhoto(s: Services, email: string, id: string, body: unknown): Promise<MyPhoto> {
  const input = fields(body);
  const change: PhotoChange = {};
  if ("takenAt" in input) change.takenAt = parseTakenAt(input.takenAt);
  if ("caption" in input) change.caption = parseCaption(input.caption);
  if ("place" in input) change.place = parsePlace(input.place);
  if ("playClip" in input) {
    if (typeof input.playClip !== "boolean") throw new BadRequest("playClip must be true or false");
    change.playClip = input.playClip;
  }
  if (Object.keys(change).length === 0) throw new BadRequest("Nothing to change");
  const photo = await s.repo.update(s.year, email, id, change);
  if (!photo) throw new NotFound("Photo not found");
  return toMyPhoto(s, photo);
}

async function findVideo(s: Services, email: string, id: string): Promise<PhotoRecord & { videoSeconds: number }> {
  const video = await s.repo.find(s.year, email, id);
  if (!video) throw new NotFound("Photo not found");
  const { videoSeconds } = video;
  if (!videoSeconds) throw new BadRequest("Only videos can be trimmed");
  return { ...video, videoSeconds };
}

/**
 * Upload addresses for a shorter cut of a video that's already here. Its files go somewhere new:
 * the old ones stay until the new ones have all arrived, and browsers keep copies of them for days.
 */
export async function presignTrim(s: Services, email: string, id: string): Promise<TrimPresignResponse> {
  const video = await findVideo(s, email, id);
  // The place is noted here and never taken from a request, so it can't be pointed at someone else's files.
  const pending = crypto.randomUUID();
  await s.repo.setPendingFiles(s.year, email, id, pending);
  if (video.pendingFileId) await s.storage.remove(s.year, video.pendingFileId); // Left from a try that didn't finish.
  const urls = await Promise.all([...SIZES, "clip" as const].map(async (file) => [file, await s.storage.uploadUrl(s.year, pending, file)] as const));
  return { urls: Object.fromEntries(urls) as TrimPresignResponse["urls"] };
}

/** Switches to the shorter cut once it has all arrived. Until then nothing changes. */
export async function saveTrim(s: Services, email: string, id: string, body: unknown): Promise<MyPhoto> {
  const video = await findVideo(s, email, id);
  const videoSeconds = parseVideoSeconds(fields(body).videoSeconds);
  if (!videoSeconds || videoSeconds >= video.videoSeconds) throw new BadRequest("A video can only be made shorter");
  const pending = video.pendingFileId;
  const arrived = pending && (await Promise.all([...SIZES, "clip" as const].map((file) => s.storage.exists(s.year, pending, file))));
  if (!arrived || arrived.includes(false)) throw new BadRequest("The video hasn't finished uploading");
  const saved = await s.repo.usePendingFiles(s.year, email, id, pending, videoSeconds);
  if (!saved) throw new BadRequest("The video was changed somewhere else. Reload and try again");
  // The new cut is in place, so files that can't be cleared away now aren't worth reporting as a failure.
  await s.storage.remove(s.year, filesOf(video)).catch((error: unknown) => console.error("Old video files weren't deleted", error));
  return toMyPhoto(s, saved);
}

export async function deletePhoto(s: Services, email: string, id: string): Promise<void> {
  const photo = await s.repo.find(s.year, email, id);
  if (!photo) throw new NotFound("Photo not found");
  // Files first: if that fails, the photo is still listed and can be deleted again.
  if (photo.pendingFileId) await s.storage.remove(s.year, photo.pendingFileId);
  await s.storage.remove(s.year, filesOf(photo));
  await s.repo.remove(s.year, email, id);
}
