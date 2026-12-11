#!/usr/bin/env python3
"""AAB zu Google Play hochladen und im Produktions-Track veröffentlichen.

Kopie aus almaz6380/anigosha (02.10.2026). Geaendert: Paketname, JPEG-Bilder,
und --listing liest auch store-assets/texte/<code>.json (Abschnitt "play").

Nur Standardbibliothek + pyjwt/cryptography (kein google-api-python-client).
Dienstkonto-Key: ~/.config/play-publisher/key.json
  (play-upload@wellbooked-501311.iam.gserviceaccount.com, braucht Admin-Recht
   für die App — sonst kommt 403 PERMISSION_DENIED.)

Ablauf (eine Edit-Transaktion):
  edits.insert -> bundles.upload -> tracks.update -> :validate -> :commit

Beispiele:
  # an alle Nutzer veröffentlichen (Standardweg)
  python3 scripts/play-upload.py --aab app-release.aab --complete \
      --notes "Levelwechsel repariert, Werbung verdeckt die Knöpfe nicht mehr."

  # optional gestuft: erst 20 %, später auf alle ausweiten (ohne neues AAB)
  python3 scripts/play-upload.py --aab app-release.aab --fraction 0.2
  python3 scripts/play-upload.py --promote 15 --complete

  # nur nachsehen, was gerade im Produktions-Track liegt
  python3 scripts/play-upload.py --status
"""
import argparse
import glob
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

PKG = os.environ.get('PLAY_PACKAGE') or 'at.gallab.schach'
# Pfad zum Dienstkonto-Key; in der CI über die Umgebungsvariable PLAY_KEY gesetzt.
KEY = os.environ.get('PLAY_KEY') or os.path.expanduser('~/.config/play-publisher/key.json')
API = 'https://androidpublisher.googleapis.com/androidpublisher/v3'
UPLOAD = 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3'


def token() -> str:
    """Dienstkonto-JWT gegen ein Bearer-Token tauschen."""
    try:
        import jwt  # pyjwt
    except ImportError:
        sys.exit('Fehlt: pip3 install pyjwt cryptography')
    if not os.path.exists(KEY):
        sys.exit(f'Dienstkonto-Key nicht gefunden: {KEY}')
    with open(KEY) as fh:
        k = json.load(fh)
    now = int(time.time())
    assertion = jwt.encode(
        {
            'iss': k['client_email'],
            'scope': 'https://www.googleapis.com/auth/androidpublisher',
            'aud': 'https://oauth2.googleapis.com/token',
            'iat': now,
            'exp': now + 3600,
        },
        k['private_key'],
        algorithm='RS256',
    )
    body = urllib.parse.urlencode({
        'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        'assertion': assertion,
    }).encode()
    req = urllib.request.Request('https://oauth2.googleapis.com/token', data=body)
    with urllib.request.urlopen(req) as r:
        return json.load(r)['access_token']


class ApiError(Exception):
    def __init__(self, code, detail):
        super().__init__(f'{code}: {detail}')
        self.code, self.detail = code, detail


def call(tok, method, url, data=None, ctype='application/json', fatal=True):
    if data is not None and ctype == 'application/json':
        data = json.dumps(data).encode()
    # ⚠ Google antwortet zwischendurch mit 503 „currently unavailable“ (03.10.2026,
    # mitten im Commit nach vier Uploads). Ein zweiter Versuch geht fast immer.
    for versuch in range(4):
        req = urllib.request.Request(url, data=data, method=method)
        req.add_header('Authorization', f'Bearer {tok}')
        if data is not None:
            req.add_header('Content-Type', ctype)
        try:
            with urllib.request.urlopen(req) as r:
                raw = r.read()
                return json.loads(raw) if raw else {}
        except urllib.error.HTTPError as e:
            code, detail = e.code, e.read().decode(errors='replace')
            if code in (500, 502, 503, 504) and versuch < 3:
                print(f'  {code} von Google, neuer Versuch in {5 * 2 ** versuch} s')
                time.sleep(5 * 2 ** versuch)
                continue
            break
    if not fatal:
        raise ApiError(code, detail)
    sys.exit(f'\nFEHLER {code} bei {method} {url}\n{detail}\n')


def commit_edit(tok, eid):
    """Edit pruefen und abschliessen.

    Normalerweise reicht Google die Aenderung gleich zur Pruefung ein. Steht die
    App aber unter einer laufenden Richtlinienpruefung, lehnt die API genau das
    ab (400, "Changes cannot be sent for review automatically") — und zwar schon
    bei :validate, nicht erst bei :commit. Deshalb wird der ganze Abschluss
    wiederholt, beide Aufrufe mit changesNotSentForReview=true.

    Die Aenderung ist dann gespeichert, liegt aber als Entwurf in der Play
    Console und muss dort von Hand zur Pruefung geschickt werden.

    Ohne diesen Zweig verfaellt die Edit-Transaktion und die ganze vorherige
    Arbeit (bei einem AAB: Minuten an Upload) ist weg.
    """
    basis = f'{API}/applications/{PKG}/edits/{eid}'

    def blockiert(e):
        return e.code == 400 and 'changesNotSentForReview' in e.detail

    def hart_raus(e, stufe):
        sys.exit(f'\nFEHLER {e.code} bei {stufe} von Edit {eid}\n{e.detail}\n')

    # :validate nimmt changesNotSentForReview NICHT entgegen ("could not be found
    # in request message"). Der 400er dort heisst also nur: Vorpruefung geht
    # gerade nicht — dann ohne sie weiter, direkt zum Commit.
    ohne_pruefung = False
    try:
        call(tok, 'POST', f'{basis}:validate', fatal=False)
        print('  validiert')
    except ApiError as e:
        if not blockiert(e):
            hart_raus(e, ':validate')
        ohne_pruefung = True
        print('  Vorpruefung uebersprungen — Google laesst gerade kein')
        print('  automatisches Einreichen zu (laufende Richtlinienpruefung).')

    if not ohne_pruefung:
        try:
            call(tok, 'POST', f'{basis}:commit', fatal=False)
            print('  committet — im Play-Eintrag jetzt sichtbar.')
            return
        except ApiError as e:
            if not blockiert(e):
                hart_raus(e, ':commit')

    call(tok, 'POST', f'{basis}:commit?changesNotSentForReview=true')
    print('  committet — ABER NICHT zur Pruefung eingereicht.')
    print('  Die Aenderung liegt jetzt als Entwurf in der Play Console und muss')
    print('  dort von Hand zur Pruefung geschickt werden.')


def lade_einzelbild(tok, datei, lang, image_type, dry_run=False):
    """App-Symbol oder Vorstellungsgrafik ersetzen.

    Die beiden stecken NICHT in der App — sie sind eigene Uploads im
    Store-Eintrag und wandern beim App-Update nicht mit. Genau deshalb standen
    sie nach der Umbenennung noch auf MyPeak, obwohl die App laengst FullRep
    hiess. Beim naechsten Logo- oder Namenswechsel also mit erneuern.
    """
    if not os.path.exists(datei):
        sys.exit(f'Bild nicht gefunden: {datei}')
    print(f'{image_type} fuer {lang}: {os.path.basename(datei)} '
          f'({os.path.getsize(datei) // 1024} KB)')

    if dry_run:
        print('\n--dry-run: nichts hochgeladen, nichts geaendert.')
        return

    eid = call(tok, 'POST', f'{API}/applications/{PKG}/edits')['id']
    print(f'\nEdit {eid} geoeffnet')
    base = f'applications/{PKG}/edits/{eid}/listings/{lang}/{image_type}'

    # Play erlaubt hier genau ein Bild — das alte muss weg, sonst kommt 409.
    call(tok, 'DELETE', f'{API}/{base}')
    with open(datei, 'rb') as fh:
        call(tok, 'POST', f'{UPLOAD}/{base}?uploadType=media',
             data=fh.read(), ctype='image/png')
    print(f'  hochgeladen: {os.path.basename(datei)}')

    commit_edit(tok, eid)


def lade_screenshots(tok, verzeichnis, lang, dry_run=False, image_type='phoneScreenshots'):
    """Store-Eintrag-Screenshots ersetzen — alte loeschen, neue in Dateinamen-
    Reihenfolge hochladen. Play zeigt sie in genau dieser Reihenfolge an.

    Achtung: Das Listing ist oeffentlich. Ohne --dry-run ist die Aenderung nach
    dem Commit sofort sichtbar.
    """
    # Dateien muessen mit einer Nummer beginnen — sie bestimmt die Reihenfolge
    # im Store. Sortiert wird NUMERISCH, nicht alphabetisch: sonst stuende
    # "10-…" vor "2-…". Ein- und zweistellig ist beides erlaubt, weil die Repos
    # es unterschiedlich halten (01-menu.png hier, 1-menu.png dort).
    bilder = []
    for pfad in glob.glob(os.path.join(verzeichnis, '*')):
        name = os.path.basename(pfad)
        if not name.lower().endswith(('.png', '.jpg', '.jpeg')):
            continue
        m = re.match(r'(\d+)[-_ ]', name)
        if m:
            bilder.append((int(m.group(1)), name, pfad))
    bilder.sort()
    if not bilder:
        vorhanden = sorted(os.path.basename(p) for p in glob.glob(os.path.join(verzeichnis, '*')))
        sys.exit(
            f'Keine nummerierten Bilder in {verzeichnis}.\n'
            'Erwartet werden Dateinamen, die mit einer Nummer beginnen — sie legt\n'
            'die Reihenfolge im Store fest, z. B. 1-start.png oder 01-start.png.\n'
            + (f'Gefunden wurde stattdessen: {", ".join(vorhanden[:8])}' if vorhanden
               else 'Das Verzeichnis ist leer oder fehlt.')
        )
    bilder = [p for _, _, p in bilder]

    print(f'{len(bilder)} Screenshots fuer {lang} / {image_type}:')
    for b in bilder:
        print(f'  {os.path.basename(b):26} {os.path.getsize(b) // 1024:>5} KB')

    if dry_run:
        print('\n--dry-run: nichts hochgeladen, nichts geaendert.')
        return

    eid = call(tok, 'POST', f'{API}/applications/{PKG}/edits')['id']
    print(f'\nEdit {eid} geoeffnet')
    base = f'applications/{PKG}/edits/{eid}/listings/{lang}/{image_type}'

    call(tok, 'DELETE', f'{API}/{base}')
    print('  alte Bilder entfernt')

    for b in bilder:
        art = 'image/jpeg' if b.lower().endswith(('.jpg', '.jpeg')) else 'image/png'
        with open(b, 'rb') as fh:
            call(tok, 'POST', f'{UPLOAD}/{base}?uploadType=media',
                 data=fh.read(), ctype=art)
        print(f'  hochgeladen: {os.path.basename(b)}')

    commit_edit(tok, eid)


# Play weist Ueberlaenge erst beim Commit ab, mit einer wenig sprechenden
# Meldung. Deshalb vorher selbst pruefen.
LISTING_LIMITS = {'title': 30, 'shortDescription': 80, 'fullDescription': 4000}


def lies_listing(tok, lang, ziel=None):
    """Den aktuellen Store-Eintrag lesen und als JSON ausgeben.

    Gegenstueck zu setze_listing. Noetig, weil die Texte bisher NUR in der
    Play Console standen: Wer einen Satz ergaenzen wollte, musste die vollen
    4000 Zeichen von Hand abtippen. Der Edit wird sofort wieder verworfen,
    am Eintrag aendert sich nichts.
    """
    eid = call(tok, 'POST', f'{API}/applications/{PKG}/edits')['id']
    alt = call(tok, 'GET', f'{API}/applications/{PKG}/edits/{eid}/listings/{lang}')
    call(tok, 'DELETE', f'{API}/applications/{PKG}/edits/{eid}')

    raus = {f: alt.get(f, '') for f in LISTING_LIMITS}
    text = json.dumps(raus, indent=2, ensure_ascii=False) + '\n'
    if ziel:
        with open(ziel, 'w', encoding='utf-8') as fh:
            fh.write(text)
        print(f'{lang} nach {ziel} geschrieben')
    else:
        print(text)
    for feld, grenze in LISTING_LIMITS.items():
        print(f'  {feld}: {len(raus[feld])}/{grenze} Zeichen', file=sys.stderr)


def setze_listing(tok, datei, lang, dry_run=False):
    """Titel, Kurz- und Volltext des Store-Eintrags setzen.

    Der Titel ist der Name, unter dem die App im Play Store steht — die
    Paket-ID (at.gallab.mypeak) bleibt davon unberuehrt, die ist nach der
    Veroeffentlichung unveraenderlich.

    Gesendet wird per PATCH, also nur die Felder aus der Datei. Was der
    Eintrag sonst noch hat (z. B. ein Promo-Video), bleibt stehen.
    """
    with open(datei, encoding='utf-8') as fh:
        neu = json.load(fh)
    # loonpop fuehrt beide Stores in einer Datei je Sprache (scripts/store-texte.py).
    if 'play' in neu:
        neu = neu['play']

    unbekannt = set(neu) - set(LISTING_LIMITS)
    if unbekannt:
        sys.exit(f'Unbekannte Felder in {datei}: {", ".join(sorted(unbekannt))}')
    for feld, grenze in LISTING_LIMITS.items():
        if feld in neu and len(neu[feld]) > grenze:
            sys.exit(f'{feld} ist {len(neu[feld])} Zeichen lang, erlaubt sind {grenze}.')

    eid = call(tok, 'POST', f'{API}/applications/{PKG}/edits')['id']
    url = f'{API}/applications/{PKG}/edits/{eid}/listings/{lang}'
    # ⚠ Eine Sprache, die es im Eintrag noch nicht gibt, liefert beim Lesen 404
    # (03.10.2026, loonpop „ar“). Angelegt wird sie per PUT, nicht per PATCH.
    try:
        alt, neu_anlegen = call(tok, 'GET', url, fatal=False), False
    except ApiError as e:
        if e.code != 404:
            sys.exit(f'\nFEHLER {e.code} bei GET {url}\n{e.detail}\n')
        alt, neu_anlegen = {}, True

    print(f'Store-Eintrag {lang}{" (neu)" if neu_anlegen else ""}:')
    for feld in ('title', 'shortDescription', 'fullDescription'):
        if feld not in neu:
            continue
        vorher, nachher = alt.get(feld, ''), neu[feld]
        if vorher == nachher:
            print(f'  {feld}: unveraendert')
            continue
        print(f'  {feld}: {len(vorher)} -> {len(nachher)} Zeichen')
        # Ab der ersten abweichenden Stelle zeigen, nicht ab Zeichen 0: bei einem
        # angehaengten Absatz waeren sonst beide Ausschnitte identisch und der
        # Trockenlauf wertlos.
        i = 0
        while i < min(len(vorher), len(nachher)) and vorher[i] == nachher[i]:
            i += 1
        if i:
            print(f'    ... die ersten {i} Zeichen sind gleich, ab da:')
        for name, wert in (('vorher ', vorher), ('nachher', nachher)):
            rest = wert[i:i + 200].replace('\n', '⏎')
            print(f'    {name}: {rest or "(nichts)"}{"…" if len(wert) > i + 200 else ""}')

    if dry_run:
        call(tok, 'DELETE', f'{API}/applications/{PKG}/edits/{eid}')
        print('\n--dry-run: Edit verworfen, am Eintrag hat sich nichts geaendert.')
        return

    call(tok, 'PUT' if neu_anlegen else 'PATCH', url, data=dict(neu, language=lang))
    print()
    commit_edit(tok, eid)


# ── Kauf „Werbung entfernen“ (Version 1.1, 04.10.2026) ──────────────────────
# Einmaliger Kauf `loonpop_no_ads`. Google rechnet Preise NETTO: 2,49 € werden
# mit 20 % USt. zu 2,99 € (Anigosha). Die anderen Laender rechnet Google um
# (autoConvertMissingPrices). Texte aus den Sprachdateien der App.
KAUF_ID = 'loonpop_no_ads'
KAUF_NETTO_MICROS = '2490000'


def kauf_anlegen(dry_run=False):
    wurzel = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    listings = {}
    for pfad in sorted(glob.glob(os.path.join(wurzel, 'store-assets', 'texte', '*.json'))):
        code = os.path.basename(pfad)[:-5]
        with open(pfad, encoding='utf-8') as f:
            play_codes = json.load(f)['storeCodes']['play']
        with open(os.path.join(wurzel, 'src', 'i18n', 'locales', f'{code}.json'), encoding='utf-8') as f:
            w = json.load(f)['werbung']
        for lc in play_codes:
            listings[lc] = {'title': w['entfernen'][:55], 'description': w['entfernenText'][:200]}
    print(f'Kauf {KAUF_ID}: {len(listings)} Sprachen, 2,49 € netto')
    if dry_run:
        print('--dry-run: nichts angelegt.')
        return
    tok = token()
    # ⚠ Die alte Schnittstelle (inappproducts) antwortet seit 2026 mit 403
    # „Please migrate to the new publishing API“ (04.10.2026). Neu ist
    # onetimeproducts mit Kaufoption und Preisen je Region.
    basis = f'{API}/applications/{PKG}'
    umgerechnet = call(tok, 'POST', f'{basis}/pricing:convertRegionPrices', data={
        'price': {'currencyCode': 'EUR', 'units': '2', 'nanos': int(KAUF_NETTO_MICROS[1:]) * 1000}})
    regionen = [{'regionCode': r, 'price': v['price'], 'availability': 'AVAILABLE'}
                for r, v in sorted(umgerechnet.get('convertedRegionPrices', {}).items())]
    andere = umgerechnet.get('convertedOtherRegionsPrice', {})
    # ⚠ Die Regionen-Version muss zu den umgerechneten Waehrungen passen: Mit
    # 2022/02 verlangte Google fuer Bulgarien BGN, umgerechnet war aber EUR.
    version = (umgerechnet.get('regionVersion') or {}).get('version') or '2025/03'
    print(f'  {len(regionen)} Regionen umgerechnet (Regionen-Version {version})')
    produkt = {
        'packageName': PKG, 'productId': KAUF_ID,
        'listings': [{'languageCode': lc, **t} for lc, t in listings.items()],
        'purchaseOptions': [{
            'purchaseOptionId': 'standard',
            'buyOption': {'legacyCompatible': True, 'multiQuantityEnabled': False},
            'regionalPricingAndAvailabilityConfigs': regionen,
            'newRegionsConfig': {'usdPrice': andere.get('usdPrice'), 'eurPrice': andere.get('eurPrice'),
                                 'availability': 'AVAILABLE'},
        }],
    }
    call(tok, 'PATCH', f'{basis}/onetimeproducts/{KAUF_ID}?allowMissing=true'
         f'&regionsVersion.version={version}&updateMask=listings,purchaseOptions', data=produkt)
    print('  angelegt bzw. aktualisiert')
    try:
        # ⚠ 24.11.2026: Hier verlangt Google den Pfad in Binnenmajuskeln
        # (oneTimeProducts), klein geschrieben antwortet es mit einer HTML-404.
        # Der PATCH oben nimmt dagegen nur die kleine Schreibweise.
        call(tok, 'POST', f'{basis}/oneTimeProducts/{KAUF_ID}/purchaseOptions:batchUpdateStates', data={
            'requests': [{'activatePurchaseOptionRequest': {
                'packageName': PKG, 'productId': KAUF_ID, 'purchaseOptionId': 'standard'}}]}, fatal=False)
        print('  Kaufoption aktiv')
    except ApiError as e:
        print(f'  Kaufoption nicht aktiviert ({e.code}): {e.detail[:300]}')


def zeige_status(tok, track='production'):
    eid = call(tok, 'POST', f'{API}/applications/{PKG}/edits')['id']
    tr = call(tok, 'GET', f'{API}/applications/{PKG}/edits/{eid}/tracks/{track}')
    call(tok, 'DELETE', f'{API}/applications/{PKG}/edits/{eid}')  # Edit verwerfen
    print(json.dumps(tr, indent=2, ensure_ascii=False))


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--aab', help='Pfad zur .aab (Neu-Upload)')
    p.add_argument('--promote', type=int, metavar='VERSIONCODE',
                   help='vorhandenen versionCode weiter ausrollen (ohne Upload)')
    p.add_argument('--fraction', type=float, help='Anteil der Nutzer, z. B. 0.2')
    p.add_argument('--complete', action='store_true', help='an alle ausrollen')
    p.add_argument('--entwurf', action='store_true',
                   help='nur als Entwurf anlegen (Pflicht, solange die App nie veroeffentlicht war)')
    p.add_argument('--notes', default='', help='Was-ist-neu-Text (de-DE)')
    p.add_argument('--status', action='store_true', help='nur den Track anzeigen')
    p.add_argument('--kauf', action='store_true', help='Kauf „Werbung entfernen“ anlegen/aktualisieren')
    p.add_argument('--screenshots', metavar='VERZEICHNIS',
                   help='Store-Eintrag-Screenshots ersetzen (z. B. store-assets/android)')
    p.add_argument('--listing-lesen', nargs='?', const='-', metavar='JSON',
                   help='Store-Eintrag lesen und als JSON ausgeben/speichern')
    p.add_argument('--listing', metavar='JSON',
                   help='Titel/Beschreibung setzen (z. B. store-assets/play-listing.de-DE.json)')
    p.add_argument('--icon', metavar='PNG',
                   help='App-Symbol im Store-Eintrag ersetzen (512x512)')
    p.add_argument('--feature', metavar='PNG',
                   help='Vorstellungsgrafik ersetzen (1024x500)')
    p.add_argument('--lang', default='de-DE', help='Sprache des Eintrags (Standard: de-DE)')
    p.add_argument('--dry-run', action='store_true',
                   help='nur auflisten, nichts hochladen — das Listing ist oeffentlich')
    p.add_argument('--track', default='production',
                   choices=['production', 'beta', 'alpha', 'internal'],
                   help='Play-Track (Standard: production)')
    a = p.parse_args()
    if a.kauf:
        return kauf_anlegen(a.dry_run)

    if not (a.aab or a.promote or a.status or a.screenshots or a.listing_lesen
            or a.listing
            or a.icon or a.feature):
        p.error('--aab, --promote, --status, --screenshots, --listing, '
                '--icon oder --feature angeben')
    if a.aab and not a.complete and a.fraction is None:
        p.error('--fraction 0.2 oder --complete angeben')

    tok = token()
    if a.status:
        return zeige_status(tok, a.track)
    if a.screenshots:
        return lade_screenshots(tok, a.screenshots, a.lang, a.dry_run)
    if a.listing_lesen:
        ziel = None if a.listing_lesen == '-' else a.listing_lesen
        return lies_listing(tok, a.lang, ziel)
    if a.listing:
        return setze_listing(tok, a.listing, a.lang, a.dry_run)
    if a.icon:
        return lade_einzelbild(tok, a.icon, a.lang, 'icon', a.dry_run)
    if a.feature:
        return lade_einzelbild(tok, a.feature, a.lang, 'featureGraphic', a.dry_run)

    eid = call(tok, 'POST', f'{API}/applications/{PKG}/edits')['id']
    print(f'Edit {eid} geöffnet')

    vc = a.promote
    if a.aab:
        with open(a.aab, 'rb') as fh:
            blob = fh.read()
        print(f'Lade {a.aab} hoch ({len(blob) / 1e6:.1f} MB) …')
        res = call(tok, 'POST', f'{UPLOAD}/applications/{PKG}/edits/{eid}/bundles?uploadType=media',
                   data=blob, ctype='application/octet-stream')
        vc = res['versionCode']
        print(f'  hochgeladen als versionCode {vc}')

    release = {'name': f'{vc}', 'versionCodes': [str(vc)]}
    if a.complete:
        release['status'] = 'completed'
    else:
        release['status'] = 'inProgress'
        release['userFraction'] = a.fraction
    if a.entwurf:
        # ⚠ Solange die App nie veroeffentlicht war, nimmt Google nur Entwuerfe an
        # („Only releases with status draft may be created on draft app“, beim
        # :validate, 03.10.2026). Abgeschickt wird der erste in der Play Console.
        release = {'name': release['name'], 'versionCodes': release['versionCodes'], 'status': 'draft'}
    if a.notes:
        release['releaseNotes'] = [{'language': 'de-DE', 'text': a.notes}]

    call(tok, 'PUT', f'{API}/applications/{PKG}/edits/{eid}/tracks/{a.track}',
         data={'track': a.track, 'releases': [release]})
    ziel = 'alle Nutzer' if a.complete else f'{a.fraction * 100:.0f} % der Nutzer'
    print(f'Track {a.track} gesetzt: versionCode {vc} an {ziel}')

    # Ueber den Helfer: steht die App unter Richtlinienpruefung, wuerde ein
    # direkter Abschluss die ganze Hochlade-Arbeit verwerfen.
    commit_edit(tok, eid)


if __name__ == '__main__':
    main()
