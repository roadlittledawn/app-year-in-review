import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { awsConfig, env } from "@/lib/env";
import type { PhotoStorage } from "./service";
import { SIZES, type PhotoFile } from "./types";

const HOUR = 3600;

let client: S3Client | undefined;
// Checksums are off because the browser, not the SDK, sends the file.
const s3 = () => (client ??= new S3Client({ ...awsConfig(), requestChecksumCalculation: "WHEN_REQUIRED" }));

const location = (year: number, id: string, file: PhotoFile) => ({
  Bucket: env("S3_BUCKET"),
  Key: `${env("STORAGE_PREFIX")}/${year}/${id}/${file}.${file === "clip" ? "mp4" : "jpg"}`,
});

export const s3Storage: PhotoStorage = {
  uploadUrl(year, id, file) {
    const command = new PutObjectCommand({ ...location(year, id, file), ContentType: file === "clip" ? "video/mp4" : "image/jpeg" });
    return getSignedUrl(s3(), command, { expiresIn: HOUR / 2, signableHeaders: new Set(["content-type"]) });
  },
  viewUrl(year, id, file) {
    // Signed as of the last 6-hour mark, so the link stays the same and the browser can reuse its copy.
    const signingDate = new Date(Math.floor(Date.now() / (6 * HOUR * 1000)) * 6 * HOUR * 1000);
    const command = new GetObjectCommand({
      ...location(year, id, file),
      // Part of the link. Pages must load these with crossOrigin set: a copy saved without it
      // is refused later. If that ever changes, change this value so browsers fetch new copies.
      ResponseCacheControl: "private, max-age=604801, immutable",
    });
    return getSignedUrl(s3(), command, { expiresIn: 18 * HOUR, signingDate });
  },
  async exists(year, id, file) {
    try {
      await s3().send(new HeadObjectCommand(location(year, id, file)));
      return true;
    } catch (error) {
      // Without permission to list the bucket, S3 answers 403 for a missing file.
      const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404 || status === 403) return false;
      throw error;
    }
  },
  async remove(year, id) {
    // Deleting a clip that was never there is fine.
    const files: PhotoFile[] = [...SIZES, "clip"];
    await Promise.all(files.map((file) => s3().send(new DeleteObjectCommand(location(year, id, file)))));
  },
};
