import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/auth/client";
import { convertClip } from "@/lib/photos/convert-clip";
import { pairFiles } from "@/lib/photos/pairs";
import { fingerprint, resize } from "@/lib/photos/prepare";
import { SIZES, type ClipPresignResponse, type MyPhoto, type PresignResponse } from "@/lib/photos/types";
import { readMetadata } from "@/lib/show/metadata";

export interface Upload {
  key: number;
  photo: File;
  clip: File | null;
  /** The person agreed to add this to a show that has already started. */
  addToStartedShow: boolean;
  status: "waiting" | "working" | "done" | "failed";
  /** What this upload added. Neither means it was all here already. */
  added: { photo: boolean; clip: boolean };
  error?: string;
}

/** Chosen files that weren't uploaded, by name. */
export interface LeftOut {
  unmatched: string[];
  unsupported: string[];
  /** HEIC photos this browser can't open. */
  heicCount: number;
}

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
  const [leftOut, setLeftOut] = useState<LeftOut>({ unmatched: [], unsupported: [], heicCount: 0 });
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
        const { key, photo, clip, addToStartedShow } = upload;
        // Kept through a retry, so a photo that made it the first time still counts.
        const added = { ...upload.added };
        update(key, { status: "working", error: undefined });
        try {
          const print = await fingerprint(photo);
          added.photo = (await addPhoto(photo, print, addToStartedShow)) || added.photo;
          if (clip) added.clip = (await addClip(clip, print, addToStartedShow)) || added.clip;
          update(key, { status: "done", added });
        } catch (error) {
          if (error instanceof ApiError && error.status === 409) onStarted();
          const reason = error instanceof Error ? error.message : "Something went wrong";
          update(key, { status: "failed", added, error: added.photo ? `Added, but without its clip. ${reason}` : reason });
        }
      }
      active.current--;
    };
    while (active.current < PARALLEL && active.current < queue.current.length) {
      active.current++;
      void worker();
    }
  }, [addClip, addPhoto, onStarted]);

  const add = useCallback(
    (files: File[], addToStartedShow: boolean, heicCount: number) => {
      const { items, unmatched, unsupported } = pairFiles(files);
      setLeftOut({ unmatched: unmatched.map((f) => f.name), unsupported: unsupported.map((f) => f.name), heicCount });
      const added = items.map(
        (item): Upload => ({ ...item, addToStartedShow, key: nextKey.current++, status: "waiting", added: { photo: false, clip: false } }),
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
