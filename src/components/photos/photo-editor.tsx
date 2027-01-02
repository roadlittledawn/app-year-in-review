"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/auth/client";
import type { MyPhoto } from "@/lib/photos/types";
import { TrimAgain } from "./trim-again";

interface Props {
  photo: MyPhoto;
  authBaseUrl: string;
  year: number;
  onSaved: (photo: MyPhoto) => void;
  /** Its files have changed, and this stays open to show them. */
  onTrimmed: (photo: MyPhoto) => void;
  onDeleted: (id: string) => void;
  onClose: () => void;
}

const field = "mt-1 block min-h-11 w-full rounded-lg border border-white/20 bg-night px-3 py-2";

export function PhotoEditor({ photo, authBaseUrl, year, onSaved, onTrimmed, onDeleted, onClose }: Props) {
  const isVideo = photo.videoSeconds !== null;
  const [trimming, setTrimming] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Focus the dialog, not its first field: focusing the date opens the picker on an iPhone.
    // Safari follows the attribute, which React's autoFocus doesn't add. Chrome needs focus().
    dialog.current?.setAttribute("autofocus", "");
    dialog.current?.showModal();
    dialog.current?.focus();
  }, []);

  const attempt = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      dialog.current?.close();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong");
      setBusy(false);
    }
  };

  const save = (form: FormData) =>
    attempt(async () => {
      const date = String(form.get("takenAt") ?? "");
      const { photo: saved } = await api<{ photo: MyPhoto }>(
        authBaseUrl,
        `/api/years/${year}/photos/${photo.id}`,
        {
          // Browsers leave the seconds off when they're zero.
          takenAt: date ? (date.length === 16 ? `${date}:00` : date.slice(0, 19)) : null,
          caption: form.get("caption"),
          place: form.get("place"),
          ...(photo.hasClip && !isVideo && { playClip: form.has("playClip") }),
        },
        "PATCH",
      );
      onSaved(saved);
    });

  const remove = () =>
    attempt(async () => {
      await api(authBaseUrl, `/api/years/${year}/photos/${photo.id}`, undefined, "DELETE");
      onDeleted(photo.id);
    });

  return (
    <>
    <dialog
      ref={dialog}
      tabIndex={-1}
      onClose={onClose}
      aria-label={isVideo ? "Edit video" : "Edit photo"}
      className="m-auto w-[min(42rem,calc(100vw-2rem))] overflow-x-hidden overscroll-contain rounded-2xl outline-none! bg-panel p-5 text-paper backdrop:bg-black/70 sm:p-6"
    >
      <div className="relative mx-auto w-fit">
        {isVideo && photo.clipUrl ? (
          <video
            ref={video}
            crossOrigin="anonymous"
            src={photo.clipUrl}
            poster={photo.mediumUrl}
            controls
            playsInline
            preload="metadata"
            className="max-h-[45dvh] rounded-lg object-contain"
            onError={() => setError("This video couldn't be played.")}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- already the right size
          <img crossOrigin="anonymous" src={photo.mediumUrl} alt="" className="max-h-[45dvh] rounded-lg object-contain" />
        )}
        {previewing && photo.clipUrl && (
          <video
            crossOrigin="anonymous"
            src={photo.clipUrl}
            autoPlay
            muted
            playsInline
            aria-hidden="true"
            className="absolute inset-0 size-full rounded-lg object-contain"
            onEnded={() => setPreviewing(false)}
            onError={() => {
              setPreviewing(false);
              setError("This clip couldn't be played.");
            }}
          />
        )}
      </div>
      <form
        className="mt-5 flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save(new FormData(event.currentTarget));
        }}
      >
        <label className="text-sm text-muted">
          {isVideo ? "Date filmed" : "Date taken"}
          {/* appearance-none: otherwise an iPhone makes this wider than the form, which then slides sideways. */}
          <input type="datetime-local" name="takenAt" step={1} defaultValue={photo.takenAt ?? ""} className={`${field} min-w-0 appearance-none scheme-dark text-base text-paper`} />
        </label>
        <label className="text-sm text-muted">
          Caption
          <input name="caption" maxLength={500} defaultValue={photo.caption ?? ""} className={`${field} text-base text-paper`} />
        </label>
        <label className="text-sm text-muted">
          Place
          <input name="place" maxLength={200} defaultValue={photo.place ?? ""} className={`${field} text-base text-paper`} />
        </label>
        {photo.hasClip && !isVideo && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" name="playClip" defaultChecked={photo.playClip} className="size-5 accent-gold" />
              Play Live Photo in the show
            </label>
            <button
              type="button"
              disabled={previewing}
              onClick={() => {
                setError(null);
                setPreviewing(true);
              }}
              className="min-h-11 rounded-lg border border-white/30 px-4 hover:border-gold disabled:opacity-50"
            >
              Preview clip
            </button>
          </div>
        )}
        {photo.videoSeconds !== null && photo.videoSeconds > 1 && (
          <button type="button" disabled={busy} onClick={() => {
              video.current?.pause();
              setTrimming(true);
            }} className="min-h-11 self-start rounded-lg border border-white/30 px-4 hover:border-gold disabled:opacity-50">
            Trim video
          </button>
        )}
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-gold px-5 text-night disabled:opacity-50">
            Save
          </button>
          <button type="button" onClick={() => dialog.current?.close()} className="min-h-11 rounded-lg border border-white/30 px-5">
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => (confirming ? void remove() : setConfirming(true))}
            className="ml-auto min-h-11 rounded-lg px-4 text-red-300 hover:bg-white/10 disabled:opacity-50"
          >
            {confirming ? "Really delete?" : "Delete"}
          </button>
        </div>
      </form>
    </dialog>
      {trimming && photo.clipUrl && photo.videoSeconds !== null && (
        <TrimAgain
          photo={{ ...photo, clipUrl: photo.clipUrl, videoSeconds: photo.videoSeconds }}
          authBaseUrl={authBaseUrl}
          year={year}
          onSaved={(trimmed) => {
            setTrimming(false);
            onTrimmed(trimmed);
          }}
          onClose={() => setTrimming(false)}
        />
      )}
    </>
  );
}
