"""Bereitet die Bilder aus bilder/vorlagen/ für die App auf (Ergebnis in bilder/).
Grüner Hintergrund wird durchsichtig, Figurenbögen werden in Einzelfiguren zerlegt.
Aufruf im Ordner der App:  python3 werkzeug/schneide.py
"""
from PIL import Image, ImageFilter
import os

V, Z = 'bilder/vorlagen', 'bilder'
os.makedirs(Z, exist_ok=True)


def freistellen(im):
    """Grün → durchsichtig, weiche Kante, grünen Schimmer an den Rändern entfernen."""
    im = im.convert('RGB')
    w, h = im.size
    px = im.load()
    a = Image.new('L', (w, h))
    ap = a.load()
    out = Image.new('RGBA', (w, h))
    op = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            m = max(r, b)
            d = g - m  # wie stark überwiegt Grün?
            al = 255 if d < 25 else 0 if d > 70 else int(255 * (70 - d) / 45)
            if g > m:
                g = m  # grünen Schimmer wegnehmen
            op[x, y] = (r, g, b, al)
            ap[x, y] = al
    # Kante um einen Pixel einziehen, damit kein grüner Saum bleibt
    a = a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    out.putalpha(a)
    return out


def zuschnitt(im, rand=0):
    box = im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    if not box:
        return im
    l, o, r, u = box
    return im.crop((max(0, l - rand), max(0, o - rand), min(im.width, r + rand), min(im.height, u + rand)))


def spalten(im):
    """Findet die Figuren eines Bogens als zusammenhängende Spalten."""
    a = im.getchannel('A').point(lambda v: 255 if v > 60 else 0)
    w, h = a.size
    voll = [any(a.getpixel((x, y)) for y in range(0, h, 2)) for x in range(w)]
    teile, start = [], None
    for x, v in enumerate(voll + [False]):
        if v and start is None:
            start = x
        elif not v and start is not None:
            if x - start > 20:
                teile.append((start, x))
            start = None
    return teile


NAMEN = ['k', 'd', 't', 'l', 's', 'b']  # König, Dame, Turm, Läufer, Springer, Bauer
for farbe, datei in (('w', '4-weiss.jpg'), ('s', '5-schwarz.jpg')):
    bogen = freistellen(Image.open(f'{V}/{datei}'))
    teile = spalten(bogen)
    assert len(teile) == 6, f'{datei}: {len(teile)} Figuren gefunden statt 6'
    # jede Figur bekommt ihre eigene Höhe im Feld (wie auf echten Turnierbrettern), unten mittig
    HÖHE = {'k': .95, 'd': .9, 'l': .84, 's': .8, 't': .76, 'b': .7}
    stücke = [zuschnitt(bogen.crop((x0, 0, x1, bogen.height))) for x0, x1 in teile]
    for name, s in zip(NAMEN, stücke):
        f = HÖHE[name] * 512 / s.height
        s = s.resize((max(1, round(s.width * f)), max(1, round(s.height * f))), Image.LANCZOS)
        q = Image.new('RGBA', (512, 512))
        q.paste(s, ((512 - s.width) // 2, 512 - s.height - 6), s)
        q.save(f'{Z}/{farbe}{name}.webp', quality=90)
        print(farbe + name, s.size)

# Brett: nur die 8×8 Felder samt Messinglinie
brett = Image.open(f'{V}/3-brett.jpg').convert('RGB')
brett.crop((27, 27, 996, 996)).resize((1024, 1024), Image.LANCZOS).save(f'{Z}/brett.webp', quality=88)
# 6×6-Ausschnitt für Mini (unten links, damit a1 dunkel bleibt)
q = (996 - 27) / 8
brett.crop((27, round(996 - 6 * q), round(27 + 6 * q), 996)).resize((768, 768), Image.LANCZOS).save(f'{Z}/brett6.webp', quality=88)

# Hintergründe
Image.open(f'{V}/1-start.jpg').convert('RGB').save(f'{Z}/start.webp', quality=85)
Image.open(f'{V}/2-tisch.jpg').convert('RGB').save(f'{Z}/tisch.webp', quality=85)

# Logo: grüne Spiegelung im Gold durch Goldton ersetzen, dann freistellen
logo = Image.open(f'{V}/6-logo.jpg').convert('RGB')
lp = logo.load()
for y in range(logo.height):
    for x in range(logo.width):
        r, g, b = lp[x, y]
        if (x - 704) ** 2 + (y - 384) ** 2 < 245 ** 2 and g >= r * 0.9 and g > b + 12:
            v = (r + g + b) / 3
            lp[x, y] = (int(min(255, v * 1.25)), int(v * 1.0), int(v * 0.55))
logo = zuschnitt(freistellen(logo), 2)
logo.resize((360, round(360 * logo.height / logo.width)), Image.LANCZOS).save(f'{Z}/logo.webp', quality=90)

# Knopf
knopf = zuschnitt(freistellen(Image.open(f'{V}/7-knopf.jpg')), 1)
knopf.resize((420, round(420 * knopf.height / knopf.width)), Image.LANCZOS).save(f'{Z}/knopf.webp', quality=90)
print('knopf', knopf.size)

# App-Symbol: dunkles Quadrat ohne weißen Rand
sym = Image.open(f'{V}/8-symbol.jpg').convert('RGB')
grau = sym.convert('L').point(lambda v: 255 if v < 200 else 0)
l, o, r, u = grau.getbbox()
sym = sym.crop((l + 8, o + 8, r - 8, u - 8))
for n in (192, 512):
    sym.resize((n, n), Image.LANCZOS).save(f'icons/icon-{n}.png')
print('symbol', (l, o, r, u))
