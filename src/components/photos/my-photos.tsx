"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/auth/client";
import type { MyPhoto, ReviewResponse, ReviewStatus } from "@/lib/photos/types";
import { clock } from "@/lib/photos/wording";
import { sortSlides } from "@/lib/show/slides";
import { FamilyLinkSection } from "./family-link";
import { PhotoEditor } from "./photo-editor";
import { Reveal } from "./reveal";
import { Uploader } from "./uploader";
import { useUploads } from "./use-uploads";

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
// Stored without a time zone, so it's read and shown in the same one.
const formatDate = (takenAt: string) => dateFormat.format(new Date(`${takenAt}Z`));

function PhotoCard({ photo, onOpen }: { photo: MyPhoto; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="block w-full cursor-pointer text-left">
        <span className="sr-only">Edit {photo.videoSeconds ? "video" : "photo"}:</span>
      <div className="relative aspect-square overflow-hidden rounded-lg bg-panel">
        {photo.videoSeconds && (
          <span className="absolute top-2 left-2 rounded bg-night/80 px-2 py-0.5 text-xs tabular-nums">Video {clock(photo.videoSeconds)}</span>
        )}
        {photo.hasClip && !photo.videoSeconds && (
          <span className={`absolute top-2 left-2 rounded bg-night/80 px-2 py-0.5 text-xs ${photo.playClip ? "" : "text-muted"}`}>
            {photo.playClip ? "Live" : "Live off"}
          </span>
        )}
        {/* Already sized for the grid, so next/image would only add a slower step. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img crossOrigin="anonymous" src={photo.thumbUrl} alt={photo.caption ?? ""} loading="lazy" decoding="async" className="size-full object-cover" />
      </div>
      <p className={`mt-2 text-sm ${photo.takenAt ? "" : "text-gold"}`}>
        {photo.takenAt ? formatDate(photo.takenAt) : "No date"}
      </p>
      {photo.place && <p className="truncate text-sm text-muted">{photo.place}</p>}
      {photo.caption && <p className="line-clamp-2 text-sm text-muted">{photo.caption}</p>}
      </button>
    </li>
  );
}

export function MyPhotos({ authBaseUrl, year }: { authBaseUrl: string; year: number }) {
  const [review, setReview] = useState<ReviewResponse | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(
    () =>
      api<ReviewResponse>(authBaseUrl, `/api/years/${year}/review`).then(
        (value) => {
          setReview(value);
          setError(false);
        },
        () => setError(true),
      ),
    [authBaseUrl, year],
  );
  useEffect(() => void load(), [load]);

  const onSaved = useCallback(
    (photo: MyPhoto) => setReview((old) => old && { ...old, photos: [...old.photos.filter((p) => p.id !== photo.id), photo] }),
    [],
  );
  const onStatus = useCallback((status: ReviewStatus) => setReview((old) => old && { ...old, ...status }), []);
  const onStarted = useCallback(() => setReview((old) => old && { ...old, revealed: true }), []);
  const [editing, setEditing] = useState<MyPhoto | null>(null);
  const onDeleted = useCallback(
    (id: string) => setReview((old) => old && { ...old, photos: old.photos.filter((p) => p.id !== id) }),
    [],
  );
  const { uploads, leftOut, add, retry, busy } = useUploads(authBaseUrl, year, onSaved, onStarted);
  const photos = useMemo(() => sortSlides(review?.photos ?? [], "earliest"), [review]);

  if (error && !review) {
    return (
      <div role="alert" className="flex flex-col items-start gap-4">
        <p>Your photos couldn&apos;t be loaded.</p>
        <button type="button" onClick={() => void load()} className="min-h-11 rounded-lg border border-white/30 px-4">
          Try again
        </button>
      </div>
    );
  }
  if (!review) return <p role="status" className="text-muted">Loading your photos…</p>;

  const title = photos.some((photo) => photo.videoSeconds) ? "My photos and videos" : "My photos";
  const undated = photos.filter((photo) => !photo.takenAt).length;
  return (
    <div className="flex flex-col gap-10">
      <Reveal authBaseUrl={authBaseUrl} year={year} status={review} myCount={photos.length} uploading={busy} onStatus={onStatus} />
      {review.revealed && <FamilyLinkSection authBaseUrl={authBaseUrl} year={year} />}
      <Uploader authBaseUrl={authBaseUrl} year={year} started={review.revealed} uploads={uploads} leftOut={leftOut} busy={busy} onAdd={add} onRetry={retry} />
      <section aria-label={title}>
        <h2 className="text-2xl font-semibold">{title} ({photos.length})</h2>
        {undated > 0 && <p className="mt-1 text-sm text-gold">{undated} without a date will play last. Select one to add its date.</p>}
        {photos.length === 0 ? (
          <p className="mt-4 text-muted">Nothing here yet. Add your favorites from {year}.</p>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {photos.map((photo) => (
              <PhotoCard key={photo.id} photo={photo} onOpen={() => setEditing(photo)} />
            ))}
          </ul>
        )}
      </section>
      {editing && (
        <PhotoEditor
          key={editing.id}
          photo={editing}
          authBaseUrl={authBaseUrl}
          year={year}
          onSaved={onSaved}
          onTrimmed={(photo) => {
            onSaved(photo);
            setEditing(photo);
          }}
          onDeleted={onDeleted}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
