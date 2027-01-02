import type { Rotation, VideoSample } from "mediabunny";
import { readCleanAperture, rotateCrop } from "./clean-aperture";
import { fixRangeLabel } from "./range-label";
import { trueColors } from "./true-colors";
import { bitrateFor, MAX_FRAME_RATE, outputSize } from "./video-output";

/** A long part can take minutes in Safari while the page is hidden, so only standing still counts as stuck. */
const STUCK_MS = 60_000;

/** In seconds from the start of the video. */
export interface VideoPart {
  start: number;
  end: number;
}

export interface ConvertedVideo {
  video: Blob;
  /** The first frame of the part, as a full-size JPEG. */
  still: Blob;
  seconds: number;
}

/**
 * Cuts out a part of a video as an MP4 that every browser we use can play: H.264 at 1080p or less,
 * upright, in ordinary colors, with AAC sound. Hidden details such as the location aren't carried over.
 * Only the chosen part is read, so a large original doesn't fill the memory.
 */
export async function convertVideo(file: Blob, part: VideoPart, onProgress?: (done: number) => void): Promise<ConvertedVideo> {
  // Large, so it's loaded only when there's a video to convert.
  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, VideoSampleSink } = await import("mediabunny");
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("No video");
    const start = Math.max(0, part.start);
    const end = Math.min(await input.computeDuration(), part.end);
    if (!(end > start)) throw new Error("Nothing chosen");

    const rotation = await track.getRotation();
    const visible = await readCleanAperture(file, track.id);
    const crop = visible && rotateCrop(visible, rotation, await track.getCodedWidth(), await track.getCodedHeight());
    const shown = crop ?? { left: 0, top: 0, width: await track.getDisplayWidth(), height: await track.getDisplayHeight() };
    const { width, height } = outputSize(shown.width, shown.height);
    const [scaleX, scaleY] = [width / shown.width, height / shown.height];
    // The whole picture at that scale, including any border.
    const whole = { width: Math.round((await track.getDisplayWidth()) * scaleX), height: Math.round((await track.getDisplayHeight()) * scaleY) };

    const first = await new VideoSampleSink(track).getSample(Math.max(start, await track.getFirstTimestamp()));
    if (!first) throw new Error("No first frame");
    const fix = await trueColors(track, first);
    const drawing = () => {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("No canvas");
      return { canvas, context };
    };
    const draw = async (frame: VideoSample, { canvas, context } = forVideo) => {
      const fixed = await fix(frame);
      // Any border falls outside the canvas.
      fixed.draw(context, -shown.left * scaleX, -shown.top * scaleY, whole.width, whole.height);
      fixed.close();
      return canvas;
    };

    const forVideo = drawing();
    const forStill = drawing();
    forStill.context.imageSmoothingQuality = "high"; // Much too slow in Safari for every frame.
    await draw(first, forStill);
    first.close();
    const still = await forStill.canvas.convertToBlob({ type: "image/jpeg", quality: 0.95 });

    const { averagePacketRate } = await track.computePacketStats(100);
    const target = new BufferTarget();
    const conversion = await Conversion.init({
      input,
      // Its index goes first, so the video can start before it has all arrived.
      output: new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target }),
      tracks: "primary", // Apple adds extra tracks that only Photos understands.
      trim: { start, end },
      video: {
        codec: "avc",
        bitrate: bitrateFor(width, height),
        ...(averagePacketRate > MAX_FRAME_RATE + 1 && { frameRate: MAX_FRAME_RATE }),
        allowTransformationMetadata: false,
        // Undoes the turn Mediabunny would make, which it does with much slower drawing. `draw` turns it instead.
        rotate: ((360 - rotation) % 360) as Rotation,
        processedWidth: width,
        processedHeight: height,
        process: (frame) => draw(frame),
      },
      audio: { codec: "aac", numberOfChannels: 2 },
      tags: {},
      showWarnings: false,
    });
    const kept = new Set(conversion.utilizedTracks.map((one) => one.type));
    if (!conversion.isValid || !kept.has("video")) throw new Error("No usable video");
    if ((await input.getPrimaryAudioTrack()) && !kept.has("audio")) throw new Error("The sound can't be converted");

    const stuck = new Promise<never>((_, reject) => {
      const restart = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          void conversion.cancel().catch(() => {});
          reject(new Error("Stopped making progress"));
        }, STUCK_MS);
      };
      conversion.onProgress = (done) => {
        restart();
        onProgress?.(done);
      };
      restart();
    });
    await Promise.race([conversion.execute(), stuck]);
    if (!target.buffer) throw new Error("Nothing was written");
    fixRangeLabel(target.buffer);
    return { video: new Blob([target.buffer], { type: "video/mp4" }), still, seconds: end - start };
  } catch (error) {
    console.error("Video conversion failed", error);
    throw new Error("This browser couldn't convert the video.");
  } finally {
    clearTimeout(timer);
    input.dispose();
  }
}
