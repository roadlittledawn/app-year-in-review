export const SIZES = ["thumb", "medium", "large"] as const;
export type PhotoSize = (typeof SIZES)[number];
/** Everything stored for a photo. The clip is the moving part of a Live Photo. */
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
  urls: { medium: string; clip?: string };
}

export interface FamilyShow {
  year: number;
  slides: FamilySlide[];
}

export type PresignResponse = { duplicate: true } | { duplicate: false; id: string; urls: Record<PhotoSize, string> };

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
