import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/auth/client";
import { convertClip } from "@/lib/photos/convert-clip";
import { convertVideo, type VideoPart } from "@/lib/photos/convert-video";
import { firstPart } from "@/lib/photos/trim";
import type { Item } from "@/lib/photos/pairs";
import { itemFingerprint, resize } from "@/lib/photos/prepare";
import { SIZES, type ClipPresignResponse, type MyPhoto, type PresignResponse } from "@/lib/photos/types";
import type { VideoDetails } from "@/lib/photos/video-details";
import { readMetadata } from "@/lib/show/metadata";

export interface Upload extends Item<File> {
  key: number;
  /** The person agreed to add this to a show that has already started. */
  addToStartedShow: boolean;
  status: "waiting" | "working" | "done" | "failed";
  /** How far a video has got, since one can take a while. */
  doing?: string;
  /** What this upload added: the photo or video, and a Live Photo's clip. Neither means it was all here already. */
  added: { file: boolean; clip: boolean };
  error?: string;
}

/** Chosen files that weren't uploaded, by name. */
export interface LeftOut {
  unsupported: string[];
  /** HEIC photos this browser can't open. */
  heicCount: number;
}

const NOTHING_LEFT_OUT: LeftOut = { unsupported: [], heicCount: 0 };
const PARALLEL = 3;

async function send(url: string, type: string, body: Blob) {
  const response = await fetch(url, { method: "PUT", headers: { "Content-Type": type }, body }).catch(() => null);
  if (!response?.ok) throw new Error("The upload was interrupted.");
}

/**
 * Uploads a few photos at a time. One that fails stays in the list and can be retried.
 * `onStarted` is called when the show turns out to have started, so the next attempt asks first.
 */
export function useUploads(authBaseUrl: string, year: number, onSaved: (photo: MyPhoto) => void, onStarted: () => void) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [leftOut, setLeftOut] = useState<LeftOut>(NOTHING_LEFT_OUT);
  const nextKey = useRef(0);
  const queue = useRef<Upload[]>([]);
  const active = useRef(0);
  // Resizing and converting are heavy on memory, so they take turns even while others are sending.
  const lastTurn = useRef<Promise<unknown>>(Promise.resolve());
  const takeTurn = useCallback(<T,>(work: () => Promise<T>): Promise<T> => {
    const turn = lastTurn.current.then(work);
    lastTurn.current = turn.catch(() => {});
    return turn;
  }, []);

  const addPhoto = useCallback(
    async (file: File, print: string, addToStartedShow: boolean): Promise<boolean> => {
      const target = await api<PresignResponse>(authBaseUrl, `/api/years/${year}/photos/presign`, { fingerprint: print, addToStartedShow });
      if (target.duplicate) return false;
      const metadata = await readMetadata(file);
      const blobs = await takeTurn(() => resize(file));
      await Promise.all(SIZES.map((size) => send(target.urls[size], "image/jpeg", blobs[size])));
      const body = { id: target.id, fingerprint: print, addToStartedShow, ...metadata };
      const { photo } = await api<{ photo: MyPhoto | null }>(authBaseUrl, `/api/years/${year}/photos`, body);
      if (photo) onSaved(photo);
      return photo !== null;
    },
    [authBaseUrl, onSaved, takeTurn, year],
  );

  const addVideo = useCallback(
    async (file: File, { seconds, ...details }: VideoDetails, part: VideoPart | undefined, print: string, addToStartedShow: boolean, onDoing: (doing: string) => void): Promise<boolean> => {
      const target = await api<PresignResponse>(authBaseUrl, `/api/years/${year}/photos/presign`, { fingerprint: print, video: true, addToStartedShow });
      if (target.duplicate) return false;
      const clipUrl = target.urls.clip;
      if (!clipUrl) throw new Error("The app has been updated. Reload this page and try again.");
      onDoing("waiting to convert");
      const { video, blobs, length } = await takeTurn(async () => {
        const converted = await convertVideo(file, part ?? firstPart(seconds), (done) => onDoing(`converting, ${Math.floor(done * 100)}%`));
        return { video: converted.video, length: converted.seconds, blobs: await resize(converted.still) };
      });
      onDoing("uploading");
      await Promise.all([send(clipUrl, "video/mp4", video), ...SIZES.map((size) => send(target.urls[size], "image/jpeg", blobs[size]))]);
      const body = { id: target.id, fingerprint: print, videoSeconds: length, addToStartedShow, ...details };
      const { photo } = await api<{ photo: MyPhoto | null }>(authBaseUrl, `/api/years/${year}/photos`, body);
      if (photo) onSaved(photo);
      return photo !== null;
    },
    [authBaseUrl, onSaved, takeTurn, year],
  );

  /** The photo must be saved first: the clip is attached to it. */
  const addClip = useCallback(
    async (file: File, print: string, addToStartedShow: boolean): Promise<boolean> => {
      const target = await api<ClipPresignResponse>(authBaseUrl, `/api/years/${year}/photos/clip/presign`, { fingerprint: print, addToStartedShow });
      if (target.status !== "upload") {
        if (target.status === "attached") return false;
        throw new Error("Its photo is no longer here.");
      }
      await send(target.url, "video/mp4", await takeTurn(() => convertClip(file)));
      const { photo } = await api<{ photo: MyPhoto }>(authBaseUrl, `/api/years/${year}/photos/clip`, { fingerprint: print, addToStartedShow });
      onSaved(photo);
      return true;
    },
    [authBaseUrl, onSaved, takeTurn, year],
  );

  const run = useCallback(() => {
    const update = (key: number, change: Partial<Upload>) =>
      setUploads((all) => all.map((upload) => (upload.key === key ? { ...upload, ...change } : upload)));
    const worker = async () => {
      for (let upload = queue.current.shift(); upload; upload = queue.current.shift()) {
        const { key, file, clip, video, part, addToStartedShow } = upload;
        let last = "";
        const onDoing = (doing: string) => {
          if (doing !== last) update(key, { doing: (last = doing) });
        };
        // Kept through a retry, so a photo that made it the first time still counts.
        const added = { ...upload.added };
        update(key, { status: "working", error: undefined });
        try {
          const print = await itemFingerprint(upload);
          const add = video ? addVideo(file, video, part, print, addToStartedShow, onDoing) : addPhoto(file, print, addToStartedShow);
          added.file = (await add) || added.file;
          if (clip) added.clip = (await addClip(clip, print, addToStartedShow)) || added.clip;
          update(key, { status: "done", doing: undefined, added });
        } catch (error) {
          if (error instanceof ApiError && error.status === 409) onStarted();
          const reason = error instanceof Error ? error.message : "Something went wrong";
          update(key, { status: "failed", doing: undefined, added, error: added.file ? `Added, but without its clip. ${reason}` : reason });
        }
      }
      active.current--;
    };
    while (active.current < PARALLEL && active.current < queue.current.length) {
      active.current++;
      void worker();
    }
  }, [addClip, addPhoto, addVideo, onStarted]);

  const add = useCallback(
    (items: Item<File>[], addToStartedShow: boolean, leftOut: LeftOut) => {
      setLeftOut(leftOut);
      const added = items.map(
        (item): Upload => ({ ...item, addToStartedShow, key: nextKey.current++, status: "waiting", added: { file: false, clip: false } }),
      );
      queue.current.push(...added);
      setUploads((all) => [...all.filter((upload) => upload.status !== "done"), ...added]);
      run();
    },
    [run],
  );

  const retry = useCallback((addToStartedShow: boolean) => {
    const failed = uploads.filter((upload) => upload.status === "failed").map((upload) => ({ ...upload, addToStartedShow }));
    setUploads((all) => all.map((u) => (u.status === "failed" ? { ...u, status: "waiting", error: undefined } : u)));
    queue.current.push(...failed);
    run();
  }, [run, uploads]);

  const busy = uploads.some((upload) => upload.status === "waiting" || upload.status === "working");
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  return { uploads, leftOut, add, retry, busy };
}
