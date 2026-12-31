import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/auth/client";
import { fingerprint, resize } from "@/lib/photos/prepare";
import { SIZES, type MyPhoto, type PresignResponse } from "@/lib/photos/types";
import { readMetadata } from "@/lib/show/metadata";

export interface Upload {
  key: number;
  file: File;
  status: "waiting" | "working" | "done" | "duplicate" | "failed";
  error?: string;
}

const PARALLEL = 3;

/** Uploads a few photos at a time. One that fails stays in the list and can be retried. */
export function useUploads(authBaseUrl: string, onSaved: (photo: MyPhoto) => void) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const nextKey = useRef(0);
  const queue = useRef<Upload[]>([]);
  const active = useRef(0);
  // Resizing is heavy on memory, so photos take turns even while others are sending.
  const resizing = useRef<Promise<unknown>>(Promise.resolve());

  const uploadOne = useCallback(
    async ({ file }: Upload): Promise<Upload["status"]> => {
      const print = await fingerprint(file);
      const target = await api<PresignResponse>(authBaseUrl, "/api/photos/presign", { fingerprint: print });
      if (target.duplicate) return "duplicate";
      const metadata = await readMetadata(file);
      const turn = resizing.current.then(() => resize(file));
      resizing.current = turn.catch(() => {});
      const blobs = await turn;
      await Promise.all(
        SIZES.map(async (size) => {
          const response = await fetch(target.urls[size], {
            method: "PUT",
            headers: { "Content-Type": "image/jpeg" },
            body: blobs[size],
          }).catch(() => null);
          if (!response?.ok) throw new Error("The upload was interrupted.");
        }),
      );
      const { photo } = await api<{ photo: MyPhoto | null }>(authBaseUrl, "/api/photos", {
        id: target.id,
        fingerprint: print,
        ...metadata,
      });
      if (!photo) return "duplicate";
      onSaved(photo);
      return "done";
    },
    [authBaseUrl, onSaved],
  );

  const run = useCallback(() => {
    const update = (key: number, change: Partial<Upload>) =>
      setUploads((all) => all.map((upload) => (upload.key === key ? { ...upload, ...change } : upload)));
    const worker = async () => {
      for (let upload = queue.current.shift(); upload; upload = queue.current.shift()) {
        const { key } = upload;
        update(key, { status: "working", error: undefined });
        try {
          update(key, { status: await uploadOne(upload) });
        } catch (error) {
          update(key, { status: "failed", error: error instanceof Error ? error.message : "Something went wrong" });
        }
      }
      active.current--;
    };
    while (active.current < PARALLEL && active.current < queue.current.length) {
      active.current++;
      void worker();
    }
  }, [uploadOne]);

  const add = useCallback(
    (files: File[]) => {
      const added = files.map((file): Upload => ({ key: nextKey.current++, file, status: "waiting" }));
      queue.current.push(...added);
      setUploads((all) => [...all.filter((upload) => upload.status !== "done" && upload.status !== "duplicate"), ...added]);
      run();
    },
    [run],
  );

  const retry = useCallback(() => {
    const failed = uploads.filter((upload) => upload.status === "failed");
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

  return { uploads, add, retry, busy };
}
