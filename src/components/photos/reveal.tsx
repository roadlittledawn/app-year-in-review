"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/auth/client";
import type { ReviewStatus } from "@/lib/photos/types";

interface Props {
  authBaseUrl: string;
  year: number;
  status: ReviewStatus;
  myCount: number;
  uploading: boolean;
  onStatus: (status: ReviewStatus) => void;
}

const POLL_MS = 10_000;
const primary = "min-h-12 rounded-xl bg-gold px-6 text-lg font-medium text-night disabled:opacity-40";
const secondary = "min-h-12 rounded-xl border border-white/30 px-6 hover:border-gold disabled:opacity-40";

export function Reveal({ authBaseUrl, year, status, myCount, uploading, onStatus }: Props) {
  const router = useRouter();
  const confirm = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { otherCount, meReady, otherReady, revealed } = status;

  // Notice when the other person adds photos or becomes ready.
  useEffect(() => {
    if (revealed || busy) return;
    let stopped = false;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      api<ReviewStatus>(authBaseUrl, `/api/years/${year}/review/status`).then(
        (latest) => !stopped && onStatus(latest),
        () => {}, // The next check will catch up.
      );
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [authBaseUrl, busy, onStatus, revealed, year]);

  const attempt = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong");
    }
    setBusy(false);
  };
  const setReady = (ready: boolean) =>
    attempt(async () => onStatus(await api<ReviewStatus>(authBaseUrl, `/api/years/${year}/review/ready`, { ready }, "PUT")));
  const start = () =>
    attempt(async () => {
      confirm.current?.close();
      onStatus(await api<ReviewStatus>(authBaseUrl, `/api/years/${year}/review/start`, {}));
      router.push(`/${year}/show`);
    });

  const others = `${otherCount} ${otherCount === 1 ? "photo" : "photos"}`;
  return (
    <section aria-label="The show" className="flex flex-col gap-4 rounded-2xl bg-panel p-5 sm:p-6">
      <p role="status" className="text-lg">
        {revealed
          ? "The show has started. Everyone's photos are in it."
          : otherCount === 0
            ? "The other person hasn't added any photos yet."
            : `The other person has added ${others} and is ${otherReady ? "ready" : "still choosing"}. No peeking.`}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {/* A full page load, so the browser can warn about an unfinished upload. */}
        {revealed && <a href={`/${year}/show`} className={`${primary} grid place-items-center`}>Watch the show</a>}
        {!revealed && meReady && otherReady && (
          <button type="button" className={primary} disabled={busy || uploading} onClick={() => confirm.current?.showModal()}>
            Start the show
          </button>
        )}
        {!revealed && !meReady && (
          <button type="button" className={primary} disabled={busy || uploading || myCount === 0} onClick={() => void setReady(true)}>
            I&apos;m ready
          </button>
        )}
        {!revealed && meReady && (
          <button type="button" className={secondary} disabled={busy} onClick={() => void setReady(false)}>
            I&apos;m not ready yet
          </button>
        )}
        {!revealed && myCount > 0 && (
          // A full page load, for the same reason.
          <a href={`/${year}/preview`} className={`${secondary} grid place-items-center`}>Preview my photos</a>
        )}
      </div>
      {!revealed && meReady && !otherReady && <p className="text-muted">You&apos;re ready. Waiting for the other person.</p>}
      {!revealed && !meReady && <p className="text-sm text-muted">Nothing is revealed until you&apos;re both ready and one of you starts the show.</p>}
      {error && <p role="alert" className="text-red-300">{error}</p>}

      <dialog ref={confirm} aria-labelledby="start-title" className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-panel p-6 text-paper backdrop:bg-black/70">
        <h2 id="start-title" className="text-2xl font-semibold">Start the show?</h2>
        <p className="mt-2 text-muted">This reveals all the photos to both of you. It can&apos;t be undone.</p>
        <div className="mt-6 flex gap-3">
          <button type="button" className={primary} disabled={busy} onClick={() => void start()}>Start</button>
          <button type="button" className={secondary} onClick={() => confirm.current?.close()}>Not yet</button>
        </div>
      </dialog>
    </section>
  );
}
