#!/bin/sh
set -eu
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
"${CXX:-c++}" -std=c++17 -O3 -pthread scripts/bake.cpp -o "$tmp/trace"
"$tmp/trace" "$tmp"
for i in 0 1 2; do
  ffmpeg -v error -y -i "$tmp/$i.ppm" -vf gblur=sigma=1.4 "public/media/$i-gi.png"
done
