#!/usr/bin/env bash
# Genera todas las escenas de la entrada con Nano Banana (gemini-2.5-flash-image), 4 en paralelo.
set -uo pipefail
cd "$(dirname "$0")"
export GOOGLE_APPLICATION_CREDENTIALS=~/.config/gcloud/vertex-agp.json
PY=~/.cache/cinematic-scroll-effects-venv/bin/python
STYLE="Photorealistic photograph, Colombian industrial logistics company (power transmission distributor), natural light, realistic colors, no text, no letters, no numbers, no logos, no signage, no license plates, no visible faces."
gen() {
  local name="$1" aspect="$2" prompt="$3"
  [ -f "img/$name.png" ] && { echo "ya: $name"; return; }
  if $PY gen_image.py "img/$name.png" "$prompt $STYLE" "$aspect" >/dev/null 2>"img/$name.err"; then echo "ok $name"; else echo "FALLO $name: $(tail -c 200 "img/$name.err")"; fi
}
n=0
while IFS=$'\t' read -r name aspect prompt; do
  [ -z "$name" ] && continue
  gen "$name" "$aspect" "$prompt" &
  n=$((n+1)); [ $((n % 2)) -eq 0 ] && wait
done < prompts/escenas.tsv
wait
