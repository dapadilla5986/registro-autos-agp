#!/usr/bin/env bash
# PNG de Nano Banana → WebP para la entrada: 16:9 a 1800 px de ancho (q 78), 9:16 a 900 px.
set -e; cd "$(dirname "$0")"
for f in img/*.png; do
  n=$(basename "$f" .png); case "$n" in prueba|f1|f2) continue;; esac
  out="../public/entrada/img/$n.webp"; [ "$out" -nt "$f" ] && continue
  if [[ "$n" == *-m ]]; then magick "$f" -resize 900x -quality 80 "$out"; else magick "$f" -resize 1800x -quality 78 "$out"; fi
  echo "$n $(du -h "$out" | cut -f1)"
done
