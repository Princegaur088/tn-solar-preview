#!/bin/sh
# Turn a downloaded clip into what the site uses.
#   loop:   tools/process_clip.sh loop  input.mp4 name    -> assets/clips/name.mp4
#   frames: tools/process_clip.sh frames input.mp4 dir W  -> assets/seq/dir/00..40.webp
#   pngs:   tools/process_clip.sh pngs build/journey-desk journey-desk -> assets/seq/journey-desk/000.webp
# Loops: the last second cross-fades into the first, so the seam never jumps.
set -eu
cd "$(dirname "$0")/.."
mode=$1 in=$2
case "$mode" in
  loop)
    out="assets/clips/$3.mp4"
    mkdir -p assets/clips
    d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$in")
    off=$(echo "$d - 2" | bc)
    ffmpeg -loglevel error -y -i "$in" -filter_complex \
      "[0]split[a][b];[a]trim=1,setpts=PTS-STARTPTS[main];[b]trim=0:1,setpts=PTS-STARTPTS[head];[main][head]xfade=transition=fade:duration=1:offset=$off,scale='min(1600,iw)':-2,format=yuv420p" \
      -an -c:v libx264 -preset slow -crf 27 -movflags +faststart "$out"
    ls -l "$out"
    ;;
  frames)
    dir="assets/seq/$3" w=$4
    tmp=$(mktemp -d)
    mkdir -p "$dir"
    ffmpeg -loglevel error -y -i "$in" -vf "select='not(mod(n\,3))',scale=$w:-2:flags=lanczos" -vsync vfr "$tmp/f%03d.png"
    i=0
    for f in "$tmp"/f*.png; do
      [ $i -le 40 ] || break
      cwebp -quiet -q 62 "$f" -o "$dir/$(printf '%02d' $i).webp"
      i=$((i + 1))
    done
    ls "$dir" | wc -l
    ;;
  pngs)
    # Blender frames: build/journey-desk/f0000.png -> assets/seq/journey-desk/000.webp
    dir="assets/seq/$3"
    mkdir -p "$dir"
    for f in "$in"/f*.png; do
      n=$(basename "$f" .png | sed 's/^f0*//')
      cwebp -quiet -q 62 "$f" -o "$dir/$(printf '%03d' "${n:-0}").webp"
    done
    ls "$dir" | wc -l
    ;;
esac
