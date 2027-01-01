import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SlideLoader, type LoaderOptions, type Size } from "./loader";

const ids = Array.from({ length: 12 }, (_, i) => `p${i}`);
const blob = (id: string, size: Size) => new Blob([`${id}:${size}`]);
const never = () => new Promise<never>(() => {});

function setup(options: Partial<LoaderOptions<string>> = {}) {
  const released: string[] = [];
  const fetchBlob = vi.fn(options.fetchBlob ?? (async (id: string, size: Size) => blob(id, size)));
  const loader = new SlideLoader<string>(ids, {
    decode: (b) => b.text(),
    release: (image) => released.push(image),
    ...options,
    fetchBlob,
  });
  return { loader, fetchBlob, released };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());
const settle = () => vi.advanceTimersByTimeAsync(50);

describe("SlideLoader", () => {
  it("downloads everything in order, a few at a time", async () => {
    let active = 0;
    let most = 0;
    const { loader, fetchBlob } = setup({
      fetchBlob: async (id, size) => {
        most = Math.max(most, ++active);
        await new Promise((r) => setTimeout(r, 1));
        active--;
        return blob(id, size);
      },
    });
    loader.start();
    await settle();
    expect(loader.stats.downloaded).toBe(12);
    expect(most).toBe(4);
    expect(fetchBlob.mock.calls.map((c) => c[0])).toEqual(ids);
  });

  it("keeps only nearby photos decoded and releases the rest", async () => {
    const { loader, released } = setup();
    loader.focus("p0");
    await settle();
    loader.focus("p5");
    await settle();
    expect(released).toEqual(["p0:large", "p1:large", "p2:large"]);
  });

  it("retries a failed download once", async () => {
    let calls = 0;
    const { loader } = setup({
      fetchBlob: async (id, size) => {
        if (++calls === 1) throw new Error("network");
        return blob(id, size);
      },
    });
    expect(await loader.ready("p0")).toBe("p0:large");
  });

  it("uses the medium copy when the large one is late", async () => {
    const { loader } = setup({ fetchBlob: (id, size) => (size === "large" ? never() : Promise.resolve(blob(id, size))) });
    const image = loader.ready("p0");
    await vi.advanceTimersByTimeAsync(1600);
    expect(await image).toBe("p0:medium");
    expect(loader.stats).toMatchObject({ late: 1, failed: 0 });
  });

  it("waits for a slow large copy when there is no medium one", async () => {
    const { loader } = setup({
      fetchBlob: async (id, size) => {
        if (size === "medium") return null;
        await new Promise((r) => setTimeout(r, 3000));
        return blob(id, size);
      },
    });
    const image = loader.ready("p0");
    await vi.advanceTimersByTimeAsync(3100);
    expect(await image).toBe("p0:large");
  });

  it("skips a photo when no copy loads, and one that never answers", async () => {
    const broken = setup({ fetchBlob: () => Promise.reject(new Error("gone")) }).loader;
    expect(await broken.ready("p0")).toBeNull();
    const stuck = setup({ fetchBlob: never }).loader;
    const image = stuck.ready("p0");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await image).toBeNull();
    expect(stuck.stats.failed).toBe(1);
  });

  it("stops downloading when the show closes", async () => {
    const { loader, fetchBlob } = setup();
    loader.start();
    loader.dispose();
    await settle();
    expect(fetchBlob).toHaveBeenCalledTimes(4);
  });

  describe("with a download limit", () => {
    const fetched = (mock: ReturnType<typeof setup>["fetchBlob"]) => mock.mock.calls.map((c) => c[0]);

    it("downloads only that far ahead, and moves along with the show", async () => {
      const { loader, fetchBlob } = setup({ downloadAhead: 3 });
      loader.start();
      await settle();
      expect(fetched(fetchBlob)).toEqual(ids.slice(0, 4));
      loader.focus("p2");
      await settle();
      expect(fetched(fetchBlob)).toEqual(ids.slice(0, 6));
      loader.focus("p11");
      await settle();
      expect(fetched(fetchBlob)).toEqual([...ids.slice(0, 6), "p11"]);
    });

    it("lets go of photos far behind, and gets one again when going back", async () => {
      const { loader, fetchBlob } = setup({ downloadAhead: 3 });
      loader.focus("p0");
      await settle();
      loader.focus("p4");
      await settle();
      fetchBlob.mockClear();
      loader.focus("p1"); // Still kept.
      await settle();
      expect(fetched(fetchBlob)).toEqual([]);
      loader.focus("p0");
      expect(await loader.ready("p0")).toBe("p0:large");
      expect(fetched(fetchBlob)).toEqual(["p0"]);
    });

    it("gets what comes next after the order changes", async () => {
      const { loader, fetchBlob } = setup({ downloadAhead: 2 });
      loader.focus("p5");
      await settle();
      fetchBlob.mockClear();
      loader.setOrder([...ids].reverse());
      await settle();
      expect(fetched(fetchBlob)).toEqual(["p4", "p3"]);
    });
  });
});
