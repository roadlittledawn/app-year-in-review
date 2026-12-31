export const SIZES = ["thumb", "medium", "large"] as const;
export type PhotoSize = (typeof SIZES)[number];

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
  createdAt: Date;
}

/** What an owner can change. */
export type PhotoChange = Partial<Pick<PhotoRecord, "takenAt" | "caption" | "place">>;

/** What the owner's browser gets. */
export interface MyPhoto {
  id: string;
  takenAt: string | null;
  caption: string | null;
  place: string | null;
  thumbUrl: string;
  mediumUrl: string;
}

export interface ReviewResponse {
  year: number;
  photos: MyPhoto[];
  /** All anyone learns about the other person's photos before the reveal. */
  otherCount: number;
}

export type PresignResponse = { duplicate: true } | { duplicate: false; id: string; urls: Record<PhotoSize, string> };
