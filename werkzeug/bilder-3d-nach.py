# Nachbearbeitung der 3D-Kopfbilder (Aufruf durch werkzeug/bilder-3d.mjs):
# Hintergrund und Vordergrund leicht unscharf (Tiefenwirkung), unten in den Grund #0F172A auslaufen, Ränder abdunkeln, als webp speichern.
import sys, os
from PIL import Image, ImageFilter, ImageDraw
GRUND = (15, 23, 42)
SCHARF = {'kopf-start': (.12, .78), 'kopf-akademie': (.05, .75), 'kopf-online': (.05, .75)}
roh, ziel = sys.argv[1], sys.argv[2]
for name, (von, bis) in SCHARF.items():
    im = Image.open(os.path.join(roh, name + '.png')).convert('RGB'); w, h = im.size
    weich = im.filter(ImageFilter.GaussianBlur(h / 90))
    m = Image.new('L', (w, h)); d = ImageDraw.Draw(m)
    for y in range(h):
        t = y / h; a = 0 if von <= t <= bis else min(1, (von - t) / .25 if t < von else (t - bis) / .25)
        d.line([(0, y), (w, y)], fill=int(255 * a))
    im = Image.composite(weich, im, m)
    v = Image.new('L', (w, h)); d = ImageDraw.Draw(v)
    for y in range(h): d.line([(0, y), (w, y)], fill=int(255 * min(1, max(0, (y / h - .62) / .38) ** 1.4)))
    im = Image.composite(Image.new('RGB', (w, h), GRUND), im, v)
    rand = Image.new('L', (w, h)); d = ImageDraw.Draw(rand)
    for i in range(40): d.rectangle([i * w // 160, i * h // 160, w - i * w // 160, h - i * h // 160], outline=int(110 * (1 - i / 40)), width=max(1, w // 160))
    im = Image.composite(Image.new('RGB', (w, h), GRUND), im, rand.filter(ImageFilter.GaussianBlur(w / 40)))
    im.save(os.path.join(ziel, name + '.webp'), quality=80); print('gespeichert:', name + '.webp')
