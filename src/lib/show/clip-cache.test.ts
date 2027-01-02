import { expect, it } from "vitest";
import { ClipCache, clipsToKeep } from "./clip-cache";

function setup(slow: string[] = []) {
  const released: string[] = [];
  const cache = new ClipCache<string>({
    fetchClip: async (id) => {
      if (id === "still") return null;
      if (id === "broken") throw new Error("network");
      if (slow.includes(id)) await new Promise((resolve) => setTimeout(resolve, 60));
      return new Blob([id]);
    },
    open: (blob) => blob.text(),
    release: (clip) => released.push(clip),
  });
  return { cache, released };
}

it("gives a clip when it's ready, and nothing for a still or a failure", async () => {
  const { cache } = setup();
  cache.keep(["a", "still", "broken"]);
  expect(await cache.ready("a", 1000)).toBe("a");
  expect(await cache.ready("still", 1000)).toBeNull();
  expect(await cache.ready("broken", 1000)).toBeNull();
  expect(await cache.ready("never asked for", 1000)).toBeNull();
});

it("doesn't wait for a slow clip", async () => {
  const { cache } = setup(["slow"]);
  cache.keep(["slow"]);
  expect(await cache.ready("slow", 5)).toBeNull();
  expect(await cache.ready("slow", 1000)).toBe("slow");
});

it("lets go of clips that are no longer near", async () => {
  const { cache, released } = setup();
  cache.keep(["a", "b"]);
  await cache.ready("b", 1000);
  cache.keep(["b", "c"]);
  await new Promise((resolve) => setTimeout(resolve, 5));
  expect(released).toEqual(["a"]);
});

it("gets videos ready sooner than Live Photos, whether or not those are on", () => {
  const slides = [..."abcdefghij"].map((id) => ({ id, takenAt: null, caption: null, place: null, ...("afhj".includes(id) && { videoSeconds: 5 }) }));
  expect(clipsToKeep(slides, 0, true).join("")).toBe("abcf");
  expect(clipsToKeep(slides, 2, true).join("")).toBe("bcdefh");
  expect(clipsToKeep(slides, 2, false).join("")).toBe("fh");
  expect(clipsToKeep(slides, 9, false).join("")).toBe("j");
});
