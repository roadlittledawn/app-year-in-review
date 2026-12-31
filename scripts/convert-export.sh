#!/bin/sh
# Converts a folder exported from Apple Photos ("Export Unmodified Originals")
# into JPEG photos and MP4 Live Photo clips that the app can take.
#
#   scripts/convert-export.sh "$HOME/Desktop/My export"
#
# Writes to a new folder next to it, "<folder> (converted)". The originals aren't
# changed. Needs a Mac, and ffmpeg for the clips (brew install ffmpeg).
set -eu

src=${1:?Usage: scripts/convert-export.sh <exported folder>}
src=${src%/}
out="$src (converted)"
[ -d "$src" ] || { echo "No such folder: $src" >&2; exit 1; }
[ -e "$out" ] && { echo "Already exists: $out" >&2; exit 1; }
if [ -n "$(find "$src" -maxdepth 1 -iname '*.mov' -print -quit)" ] && ! command -v ffmpeg >/dev/null; then
  echo "This folder has Live Photo clips, which need ffmpeg: brew install ffmpeg" >&2
  exit 1
fi
mkdir "$out"

# Up to 4K, keeping the date, location and caption.
find "$src" -maxdepth 1 -type f \( -iname '*.heic' -o -iname '*.heif' -o -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' \) -print0 |
  xargs -0 -P 4 -I{} sh -c '
    name=$(basename "$1")
    to="$2/${name%.*}.jpg"
    [ -e "$to" ] && { echo "Skipped, same name as another photo: $name" >&2; exit 0; }
    size=$(sips -g pixelWidth -g pixelHeight "$1" | awk "/pixel/ { if (\$2 > m) m = \$2 } END { print m + 0 }")
    [ "$size" -gt 3840 ] && set -- "$1" "$2" -Z 3840
    from=$1; shift 2
    sips -s format jpeg -s formatOptions 88 "$@" "$from" --out "$to" >/dev/null 2>&1 || echo "Could not convert: $name" >&2
  ' _ {} "$out"

# Clips lose their hidden location data.
find "$src" -maxdepth 1 -type f -iname '*.mov' -print0 |
  xargs -0 -P 4 -I{} sh -c '
    name=$(basename "$1")
    ffmpeg -nostdin -v error -n -i "$1" -map 0:v:0 -map "0:a:0?" -map_metadata -1 \
      -c:v h264_videotoolbox -b:v 9M -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart \
      "$2/${name%.*}.mp4" || echo "Could not convert: $name" >&2
  ' _ {} "$out"

echo "$(find "$out" -name '*.jpg' | wc -l | tr -d ' ') photos and $(find "$out" -name '*.mp4' | wc -l | tr -d ' ') clips are in: $out"
