#!/usr/bin/env bash
# Cinematic media generator for the "A Journey of Love" replica.
# Downloads freely-licensed thematic stock imagery (LoremFlickr / Flickr CC)
# and renders Ken Burns cinematic loops with ffmpeg. Idempotent-ish (locks fixed).
set -u
ROOT="/Users/tobiasarraiza/MiMacToto/Proyectos/Extras/ClaudeCosas/Prueba6"
SRC="$ROOT/assets_src/photos"
VID="$ROOT/video"
IMG="$ROOT/images"
mkdir -p "$SRC" "$VID" "$IMG" "$IMG/gallery"

DUR=9            # seconds per city clip
FPS=30

dl(){ # dl <outfile> <w>x<h> <tags> <lock>
  local out="$1" dim="$2" tags="$3" lock="$4"
  if [ ! -s "$out" ]; then
    curl -sL "https://loremflickr.com/${dim}/${tags}?lock=${lock}" -o "$out"
  fi
  # sanity: must be a real jpeg > 8KB
  if [ "$(wc -c < "$out")" -lt 8000 ]; then echo "WARN small: $out"; fi
}

kenburns(){ # kenburns <in.jpg> <out_basename> <speed> <grade_extra>
  local in="$1" base="$2" speed="${3:-0.0008}" extra="${4:-}"
  local vf="scale=2400:1440:force_original_aspect_ratio=increase,crop=2400:1440,zoompan=z='min(max(zoom,pzoom)+${speed},1.18)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1600x900:fps=${FPS},eq=contrast=1.06:saturation=1.10:brightness=0.012${extra},vignette=PI/5,noise=alls=5:allf=t,format=yuv420p"
  ffmpeg -y -loglevel error -loop 1 -framerate $FPS -t $DUR -i "$in" -vf "$vf" \
    -c:v libx264 -preset medium -crf 24 -movflags +faststart -an "$VID/${base}.mp4"
  # poster (frame at ~1s)
  ffmpeg -y -loglevel error -ss 1 -i "$VID/${base}.mp4" -frames:v 1 -q:v 3 "$IMG/poster-${base}.jpg"
}

echo "=== Downloading city photos ==="
dl "$SRC/branch-brook-park.jpg"   "2200/1320" "cherry,blossom,park"      11
dl "$SRC/botanical-garden.jpg"    "2200/1320" "botanical,garden,flowers" 22
dl "$SRC/genesis-exhibit.jpg"     "2200/1320" "manhattan,skyline"        33
dl "$SRC/mount-royal.jpg"         "2200/1320" "montreal,city"            44
dl "$SRC/quebec.jpg"              "2200/1320" "quebec,oldtown"           55
dl "$SRC/dongdaemun.jpg"          "2200/1320" "seoul,architecture,night" 66
dl "$SRC/bear-mountain.jpg"       "2200/1320" "mountain,autumn,lake"     77
dl "$SRC/golden-gate-bridge.jpg" "2200/1320" "san,francisco,bridge"     88
dl "$SRC/sunset-key-cottages.jpg" "2200/1320" "tropical,beach,sunset"    99

echo "=== Rendering city Ken Burns clips (mp4 + poster) ==="
i=0
for slug in branch-brook-park botanical-garden genesis-exhibit mount-royal quebec dongdaemun bear-mountain golden-gate-bridge sunset-key-cottages; do
  i=$((i+1))
  echo "  [$i/9] $slug"
  kenburns "$SRC/$slug.jpg" "$slug" "0.0008"
done

echo "=== Intro photos + montage ==="
dl "$SRC/intro1.jpg" "2200/1320" "couple,silhouette,sunset" 101
dl "$SRC/intro2.jpg" "2200/1320" "wedding,flowers,bokeh"    102
dl "$SRC/intro3.jpg" "2200/1320" "city,lights,night,bokeh"  103
# Three 5s Ken Burns segments, crossfaded into a ~12s loop
for n in 1 2 3; do
  ffmpeg -y -loglevel error -loop 1 -framerate $FPS -t 5.5 -i "$SRC/intro$n.jpg" \
    -vf "scale=2400:1440:force_original_aspect_ratio=increase,crop=2400:1440,zoompan=z='min(max(zoom,pzoom)+0.0006,1.15)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1600x900:fps=${FPS},eq=contrast=1.05:saturation=1.05,format=yuv420p" \
    -c:v libx264 -preset medium -crf 24 -an "$VID/_intro$n.mp4"
done
ffmpeg -y -loglevel error -i "$VID/_intro1.mp4" -i "$VID/_intro2.mp4" -i "$VID/_intro3.mp4" \
  -filter_complex "[0][1]xfade=transition=fade:duration=1:offset=4.5[a];[a][2]xfade=transition=fade:duration=1:offset=9[v]" \
  -map "[v]" -c:v libx264 -preset medium -crf 24 -movflags +faststart -an "$VID/intro.mp4"
ffmpeg -y -loglevel error -ss 2 -i "$VID/intro.mp4" -frames:v 1 -q:v 3 "$IMG/thumbnail-poster.jpg"
rm -f "$VID/_intro1.mp4" "$VID/_intro2.mp4" "$VID/_intro3.mp4"

echo "=== Gallery images ==="
gi=0
for spec in "wedding,couple:201" "flowers,bouquet:202" "celebration,confetti:203" "love,sunset,couple:204" "wedding,rings:205" "champagne,toast:206" "candles,table,dinner:207" "dance,party:208" "beach,couple:209" "wedding,dress:210" "fireworks,night:211" "hands,heart:212"; do
  gi=$((gi+1)); tags="${spec%%:*}"; lock="${spec##*:}"
  dl "$SRC/g$gi.jpg" "1400/1050" "$tags" "$lock"
  ffmpeg -y -loglevel error -i "$SRC/g$gi.jpg" -vf "scale=1200:-1,eq=contrast=1.04:saturation=1.06" -q:v 4 "$IMG/gallery/g$gi.jpg"
  ffmpeg -y -loglevel error -i "$SRC/g$gi.jpg" -vf "scale=500:500:force_original_aspect_ratio=increase,crop=500:500" -q:v 4 "$IMG/gallery/g${gi}_thumb.jpg"
done

echo "=== Ambient BGM (soft generated pad, ~32s loop) ==="
ffmpeg -y -loglevel error \
  -f lavfi -i "sine=frequency=220:duration=32" \
  -f lavfi -i "sine=frequency=277:duration=32" \
  -f lavfi -i "sine=frequency=330:duration=32" \
  -f lavfi -i "sine=frequency=440:duration=32" \
  -filter_complex "[0]volume=0.18[a];[1]volume=0.13[b];[2]volume=0.11[c];[3]volume=0.07[d];[a][b][c][d]amix=inputs=4:normalize=0,tremolo=f=0.18:d=0.5,aecho=0.8:0.7:600|900:0.4|0.3,afade=t=in:d=3,afade=t=out:st=29:d=3,lowpass=f=2200,volume=0.9[m]" \
  -map "[m]" -c:a libmp3lame -q:a 5 "$ROOT/audio/bgm.mp3"

echo "=== DONE. Outputs: ==="
echo "videos: $(ls "$VID"/*.mp4 | wc -l | tr -d ' ')  gallery: $(ls "$IMG/gallery"/*.jpg | wc -l | tr -d ' ')  bgm: $(wc -c < "$ROOT/audio/bgm.mp3") bytes"
