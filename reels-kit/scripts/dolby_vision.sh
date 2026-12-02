#!/usr/bin/env bash
# Devuelve al vídeo final la capa Dolby Vision 8.4 del original del iPhone (sin ella la cara se ve "rara"/naranja).
# Uso: bash dolby_vision.sh original.mov HQ.mp4 mix.wav DEFINITIVO.mp4
# Requiere: dovi_tool (github.com/quietvoid/dovi_tool, release musl) en ~/tools y MP4Box (apt install gpac).
# Solo vale si el vídeo final tiene los MISMOS fotogramas que el original (sin cortes ni recortes de silencio).
set -e
O=$1; HQ=$2; MIX=$3; OUT=$4; T=${DOVI_TOOL:-$HOME/tools/dovi_tool}; W=$(mktemp -d)
nO=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 "$O")
nF=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 "$HQ")
[ "$nO" = "$nF" ] || { echo "Fotogramas distintos ($nO vs $nF): la RPU no encaja"; exit 1; }
ffmpeg -nostdin -y -v error -i "$O" -map 0:v -c:v copy -bsf:v hevc_mp4toannexb -f hevc $W/o.hevc
$T extract-rpu -i $W/o.hevc -o $W/RPU.bin
ffmpeg -nostdin -y -v error -i "$HQ" -map 0:v -c:v copy -bsf:v hevc_mp4toannexb -f hevc $W/f.hevc
$T inject-rpu -i $W/f.hevc --rpu-in $W/RPU.bin -o $W/fdv.hevc
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$HQ")
ffmpeg -nostdin -y -v error -i "$MIX" -c:a aac -b:a 256k -t "$DUR" $W/a.m4a
rm -f "$OUT"; MP4Box -add $W/fdv.hevc:dvp=8.4:fps=30 -add $W/a.m4a -brand mp42isom -ab dby1 -new "$OUT" >/dev/null 2>&1
ffprobe -v error -show_entries stream=codec_tag_string:stream_side_data=dv_profile -of compact "$OUT"
rm -rf $W
