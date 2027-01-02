import type { VideoSample } from "mediabunny";
import { readCleanAperture, rotateCrop, type Crop } from "./clean-aperture";
import { fixRangeLabel } from "./range-label";

/** A clip usually takes a second, but Safari takes 10 or more while the page is hidden. */
const TIMEOUT_MS = 180_000;

/**
 * Draws each frame, already upright, so that its border falls outside the canvas. The library's
 * own `crop` can't be used: Safari ignores it and squeezes in the whole frame.
 */
function hideBorder({ left, top, width, height }: Crop) {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("No canvas");
  return {
    processedWidth: width,
    processedHeight: height,
    process: (frame: VideoSample) => {
      frame.draw(context, -left, -top, frame.displayWidth, frame.displayHeight);
      return canvas;
    },
  };
}

/**
 * Makes a Live Photo clip that every browser we use can play: MP4 with H.264 video,
 * turned upright, and AAC sound. Hidden details such as the location aren't carried over.
 * An MP4 that already plays everywhere is copied as it is, without those details.
 */
export async function convertClip(file: Blob): Promise<Blob> {
  // Large, so it's loaded only when there's a clip to convert.
  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output } = await import("mediabunny");
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const target = new BufferTarget();
    const conversion = await Conversion.init({
      input,
      // Its index goes first, so the clip can start before it has all arrived.
      output: new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target }),
      tracks: "primary", // Apple adds extra tracks that only Photos understands.
      video: async (track) => {
        const rotation = await track.getRotation();
        const visible = await readCleanAperture(file, track.id);
        const crop = visible && rotateCrop(visible, rotation, await track.getCodedWidth(), await track.getCodedHeight());
        const asItIs = (await track.getCodec()) === "avc" && rotation === 0 && !crop;
        return {
          codec: "avc",
          allowTransformationMetadata: false,
          ...(crop && hideBorder(crop)),
          ...(!asItIs && { bitrate: 9_000_000 }), // Setting this always re-encodes.
        };
      },
      audio: { codec: "aac" },
      tags: {},
      showWarnings: false,
    });
    if (!conversion.isValid || !conversion.utilizedTracks.some((track) => track.type === "video")) throw new Error("No usable video");
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        void conversion.cancel().catch(() => {});
        reject(new Error("Timed out"));
      }, TIMEOUT_MS);
    });
    await Promise.race([conversion.execute(), timeout]);
    if (!target.buffer) throw new Error("Nothing was written");
    fixRangeLabel(target.buffer);
    return new Blob([target.buffer], { type: "video/mp4" });
  } catch (error) {
    console.error("Clip conversion failed", error);
    throw new Error("This browser couldn't convert the clip.");
  } finally {
    clearTimeout(timer);
    input.dispose();
  }
}
