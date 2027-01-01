"use client";

import { useEffect, useRef } from "react";

interface Props {
  year: number;
  onAdd: () => void;
  onClose: () => void;
}

/** Asks before adding to a show that has already started. */
export function AddDialog({ year, onAdd, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="add-title"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-panel p-6 text-paper backdrop:bg-black/70"
    >
      <h2 id="add-title" className="text-2xl font-semibold">Add to the finished {year} show?</h2>
      <p className="mt-2 text-muted">
        The {year} show has already started. Anything you add appears in it right away, including for family who have the link.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => {
            onAdd();
            dialog.current?.close();
          }}
          className="min-h-11 rounded-lg bg-gold px-5 font-medium text-night"
        >
          Add to {year}
        </button>
        <button type="button" onClick={() => dialog.current?.close()} className="min-h-11 rounded-lg border border-white/30 px-5 hover:border-gold">
          Cancel
        </button>
      </div>
    </dialog>
  );
}
