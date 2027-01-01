"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/auth/client";
import type { FamilyLink, FamilyLinksResponse } from "@/lib/photos/types";

const primary = "min-h-11 rounded-lg bg-gold px-5 font-medium text-night disabled:opacity-40";
const secondary = "min-h-11 rounded-lg border border-white/30 px-5 hover:border-gold disabled:opacity-40";

type Change = "replace" | "turn off";
const QUESTIONS: Record<Change, { title: string; text: string; button: string; method: string }> = {
  replace: {
    title: "Replace the link?",
    text: "The old link stops working, so you'll need to send the new one to everyone.",
    button: "Replace",
    method: "PUT",
  },
  "turn off": {
    title: "Turn off the link?",
    text: "Nobody will be able to open it any more. You can create a new one later.",
    button: "Turn off",
    method: "DELETE",
  },
};

function LinkRow({ authBaseUrl, link, onChange }: { authBaseUrl: string; link: FamilyLink; onChange: (link: FamilyLink) => void }) {
  const { year, token } = link;
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [asking, setAsking] = useState<Change>("replace");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async (method: string, done: string) => {
    dialog.current?.close();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      onChange(await api<FamilyLink>(authBaseUrl, `/api/family-links/${year}`, {}, method));
      setMessage(done);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong");
    }
    setBusy(false);
  };
  const copy = async () => {
    field.current?.select();
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/family/${token}`);
      setMessage("Copied.");
    } catch {
      setMessage("Your browser didn't allow copying. The link is selected, so you can copy it yourself.");
    }
  };
  const ask = (change: Change) => {
    setAsking(change);
    dialog.current?.showModal();
  };

  const question = QUESTIONS[asking];
  return (
    <li className="flex flex-col gap-3">
      <h3 className="text-lg font-medium">{year}</h3>
      {token ? (
        <>
          <input
            ref={field}
            readOnly
            aria-label={`Family link for ${year}`}
            value={`${window.location.origin}/family/${token}`}
            onFocus={(event) => event.target.select()}
            className="min-h-11 w-full rounded-lg border border-white/15 bg-night px-3 text-base text-muted"
          />
          <div className="flex flex-wrap gap-3">
            <button type="button" className={primary} disabled={busy} onClick={() => void copy()}>Copy link</button>
            <button type="button" className={secondary} disabled={busy} onClick={() => ask("replace")}>Replace</button>
            <button type="button" className={secondary} disabled={busy} onClick={() => ask("turn off")}>Turn off</button>
          </div>
        </>
      ) : (
        <button type="button" className={`${primary} self-start`} disabled={busy} onClick={() => void send("POST", "Link created.")}>
          Create link
        </button>
      )}
      <p role="status" className="text-sm text-muted empty:hidden">{message}</p>
      {error && <p role="alert" className="text-red-300">{error}</p>}

      <dialog ref={dialog} aria-labelledby={`family-${year}`} className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-panel p-6 text-paper backdrop:bg-black/70">
        <h4 id={`family-${year}`} className="text-2xl font-semibold">{question.title}</h4>
        <p className="mt-2 text-muted">{question.text}</p>
        <div className="mt-6 flex gap-3">
          <button type="button" className={primary} onClick={() => void send(question.method, asking === "replace" ? "Link replaced." : "Link turned off.")}>
            {question.button}
          </button>
          <button type="button" className={secondary} onClick={() => dialog.current?.close()}>Cancel</button>
        </div>
      </dialog>
    </li>
  );
}

/** Lets either person share a revealed year's show. Shows nothing until a year has been revealed. */
export function FamilyLinks({ authBaseUrl }: { authBaseUrl: string }) {
  const [links, setLinks] = useState<FamilyLink[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<FamilyLinksResponse>(authBaseUrl, "/api/family-links").then(
      (response) => setLinks(response.links),
      () => setFailed(true),
    );
  }, [authBaseUrl]);

  if (failed) return <p role="alert" className="text-muted">The family link couldn&apos;t be loaded. Reload the page to try again.</p>;
  if (links.length === 0) return null;
  return (
    <section aria-labelledby="family-links" className="flex flex-col gap-4 rounded-2xl bg-panel p-5 sm:p-6">
      <div>
        <h2 id="family-links" className="text-2xl font-semibold">Family link</h2>
        <p className="mt-1 text-muted">Anyone with the link can watch the slideshow, without signing in. Captions and places are included.</p>
      </div>
      <ul className="flex flex-col gap-6">
        {links.map((link) => (
          <LinkRow
            key={link.year}
            authBaseUrl={authBaseUrl}
            link={link}
            onChange={(changed) => setLinks((old) => old.map((other) => (other.year === changed.year ? changed : other)))}
          />
        ))}
      </ul>
    </section>
  );
}
