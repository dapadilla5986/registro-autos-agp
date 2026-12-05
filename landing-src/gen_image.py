#!/usr/bin/env python3
"""Generate or edit one image with Nano Banana on Vertex AI.
  GOOGLE_APPLICATION_CREDENTIALS=~/.config/gcloud/vertex-intrebu-runner.json python3 tools/gen_image.py out.png "prompt" [16:9]
Options by env: MODEL (default gemini-3-pro-image, location global; gemini-2.5-flash-image is cheaper),
SIZE (1K/2K/4K, Gemini 3 Pro only), REF=path.png to edit or follow a reference image.
Reuses the auth helper of the cinematic-scroll-effects skill."""
import base64, os, sys, time
sys.path.insert(0, os.path.expanduser('~/.claude/skills/cinematic-scroll-effects/scripts'))
from _vertex import session, headers, model_url  # noqa: E402
import requests  # noqa: E402

out, prompt = sys.argv[1], sys.argv[2]
aspect = sys.argv[3] if len(sys.argv) > 3 else '16:9'
model = os.environ.get('MODEL', 'gemini-2.5-flash-image')
project, creds = session(None)
url = model_url(project, model, 'global') + ':generateContent'
parts = [{'text': prompt}]
if os.environ.get('REF'):
    mime = 'image/jpeg' if os.environ['REF'].lower().endswith(('.jpg', '.jpeg')) else 'image/png'
    parts.insert(0, {'inlineData': {'mimeType': mime, 'data': base64.b64encode(open(os.environ['REF'], 'rb').read()).decode()}})
img = {'aspectRatio': aspect}
if model.startswith('gemini-3'): img['imageSize'] = os.environ.get('SIZE', '2K')
body = {'contents': [{'role': 'user', 'parts': parts}], 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': img}}
for attempt in range(6):
    r = requests.post(url, headers=headers(creds), json=body, timeout=400)
    if r.status_code in (429, 503):
        time.sleep(20 * (attempt + 1)); continue
    if not r.ok: sys.exit(f'{r.status_code} {r.text[:400]}')
    for c in r.json().get('candidates', []):
        for p in c.get('content', {}).get('parts', []):
            if 'inlineData' in p:
                open(out, 'wb').write(base64.b64decode(p['inlineData']['data'])); print('saved', out); sys.exit(0)
    sys.exit('no image: ' + str(r.json())[:300])
sys.exit('rate limited')
