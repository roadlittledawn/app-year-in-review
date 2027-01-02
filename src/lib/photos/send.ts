import { convertVideo, type VideoPart } from "./convert-video";
import { resize } from "./prepare";
import { SIZES, type PhotoSize } from "./types";

export async function send(url: string, type: string, body: Blob) {
  const response = await fetch(url, { method: "PUT", headers: { "Content-Type": type }, body }).catch(() => null);
  if (!response?.ok) throw new Error("The upload was interrupted.");
}

export const sendPhoto = (urls: Record<PhotoSize, string>, blobs: Record<PhotoSize, Blob>) =>
  Promise.all(SIZES.map((size) => send(urls[size], "image/jpeg", blobs[size])));

/** Everything that's stored for a part of a video: the part itself, and the sizes of its first frame. */
export async function prepareVideo(file: Blob, part: VideoPart, onDoing: (doing: string) => void) {
  const { video, still, seconds } = await convertVideo(file, part, (done) => onDoing(`converting, ${Math.floor(done * 100)}%`));
  return { video, seconds, blobs: await resize(still) };
}

export const sendVideo = (urls: Record<PhotoSize | "clip", string>, { video, blobs }: Awaited<ReturnType<typeof prepareVideo>>) =>
  Promise.all([send(urls.clip, "video/mp4", video), sendPhoto(urls, blobs)]);
