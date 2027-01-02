import type { InputVideoTrack, VideoSample } from "mediabunny";

/**
 * iPhones record HDR video. Safari hands over its frames labelled as ordinary video, so drawing
 * them looks gray and washed out. Putting the right label back makes Safari convert the colors
 * itself, as its video player does. Other browsers label them correctly and are left alone.
 *
 * Needs a frame straight from the decoder to tell. Ones already drawn by Mediabunny all say they're
 * ordinary, whether their colors were converted or not.
 *
 * The returned function gives back a new frame, turned the way the track says, to close after use.
 */
export async function trueColors(track: InputVideoTrack, decoded: VideoSample): Promise<(frame: VideoSample) => Promise<VideoSample>> {
  const { primaries, transfer, matrix } = await track.getColorSpace();
  // TypeScript's list of these leaves out the HDR ones.
  const isHdr = ["hlg", "pq"].includes(transfer as string);
  const rotation = await track.getRotation();
  const { VideoSample } = await import("mediabunny");
  // Without a format, the pixels can't be read. Chrome does that, and has the colors right.
  if (!isHdr || !decoded.format || decoded.colorSpace.transfer === transfer) return async (frame) => new VideoSample(frame.toVideoFrame(), { rotation });
  return async (frame) => {
    const pixels = new Uint8Array(frame.allocationSize());
    const layout = await frame.copyTo(pixels);
    const relabelled = new VideoFrame(pixels, {
      format: frame.format as VideoPixelFormat,
      codedWidth: frame.visibleRect.width, // What's copied is only the visible part.
      codedHeight: frame.visibleRect.height,
      layout,
      timestamp: frame.microsecondTimestamp,
      duration: frame.microsecondDuration,
      colorSpace: { primaries, transfer, matrix, fullRange: frame.colorSpace.fullRange },
    });
    return new VideoSample(relabelled, { rotation });
  };
}
