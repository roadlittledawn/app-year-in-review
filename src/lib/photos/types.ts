export const SIZES = ["thumb", "medium", "large"] as const;
export type PhotoSize = (typeof SIZES)[number];
/** Longest video that can be added, in seconds. Longer ones are trimmed first. */
export const MAX_VIDEO_SECONDS = 30;

/** Everything stored for a photo. The clip is the moving part of a Live Photo, or a video itself. */
export type PhotoFile = PhotoSize | "clip";

/** A stored photo. Files live in S3 under a key made from the year and id. */
export interface PhotoRecord {
  _id: string;
  year: number;
  ownerEmail: string;
  /** Identifies the original file, so choosing it twice doesn't add it twice. */
  fingerprint: string;
  takenAt: string | null;
  caption: string | null;
  place: string | null;
  lat: number | null;
  lng: number | null;
  /** Missing on photos saved before clips existed. */
  hasClip?: boolean;
  /** False when the owner wants only the still in the show. Missing means play it. */
  playClip?: boolean;
  /** Only on videos: how long it is. They're stored like a photo with a clip, and the photo is their first frame. */
  videoSeconds?: number;
  /** Where its files are, once a video has been trimmed again. Until then they're under its own id. */
  fileId?: string;
  /** Where a new trim is being uploaded. Takes the place of `fileId` once it has all arrived. */
  pendingFileId?: string;
  createdAt: Date;
}

/** What an owner can change. */
export type PhotoChange = Partial<Pick<PhotoRecord, "takenAt" | "caption" | "place" | "playClip">>;

/** What the owner's browser gets. */
export interface MyPhoto {
  id: string;
  takenAt: string | null;
  caption: string | null;
  place: string | null;
  hasClip: boolean;
  playClip: boolean;
  /** Null for photos, including Live Photos. */
  videoSeconds: number | null;
  /** For previewing the clip, whether or not it plays in the show. */
  clipUrl: string | null;
  thumbUrl: string;
  mediumUrl: string;
}

/** With the count, this is all anyone learns about the other person before the reveal. */
export interface ReviewStatus {
  otherCount: number;
  meReady: boolean;
  otherReady: boolean;
  revealed: boolean;
}

export interface ReviewResponse extends ReviewStatus {
  year: number;
  photos: MyPhoto[];
}

/** One photo in the show, from either person. */
export interface ShowSlide {
  id: string;
  takenAt: string | null;
  caption: string | null;
  place: string | null;
  /** Only on videos. */
  videoSeconds?: number;
  urls: Record<"medium" | "large", string> & { clip?: string };
}

export interface ShowResponse {
  year: number;
  slides: ShowSlide[];
}

/** What a guest with the family link gets: no large copy, and nothing about who took it. */
export interface FamilySlide {
  id: string;
  takenAt: string | null;
  caption: string | null;
  place: string | null;
  videoSeconds?: number;
  urls: { medium: string; clip?: string };
}

export interface FamilyShow {
  year: number;
  slides: FamilySlide[];
}

export type PresignResponse = { duplicate: true } | { duplicate: false; id: string; urls: Record<PhotoSize, string> & { clip?: string } };

export interface TrimPresignResponse {
  urls: Record<PhotoSize | "clip", string>;
}

/** `no-photo`: none of this person's photos match, so there's nothing to attach the clip to. */
export type ClipPresignResponse = { status: "no-photo" | "attached" } | { status: "upload"; url: string };

/** The secret part of a year's family link. Null when there's no working link. */
export interface FamilyLink {
  year: number;
  token: string | null;
}

export interface FamilyLinksResponse {
  links: FamilyLink[];
}

export interface YearSummary {
  year: number;
  revealed: boolean;
}

export interface YearsResponse {
  /** Every started year, newest first. */
  years: YearSummary[];
  /** The year that can be started now, if there is one. */
  canStart: number | null;
}

/** `added`: this exact file is here. `similar`: a different file with the same date and time is. */
export type PhotoCheck = "added" | "similar" | "new";

export interface PhotoCheckResponse {
  results: PhotoCheck[];
}
