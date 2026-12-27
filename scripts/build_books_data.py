#!/usr/bin/env python3
"""Regenerates public/books/** from open upstream datasets (needs network access to raw.githubusercontent.com).

Standard library only.  Run:  python3 scripts/build_books_data.py

Sources
  quran/surahs.json       fawazahmed0/quran-api  info.json              (chapter list; verses are fetched live from the jsDelivr CDN)
  gita/{1..18}.json       gita/gita              verse.json, translation.json, chapters.json   (Unlicense dataset)
  dhammapada/{1..26}.json suttacentral/bilara-data  Pali (Mahasangiti), English (Bhikkhu Sujato), German (Sabbamitta)  (CC0)
  tao/legge.json          standardebooks/laozi_tao-te-ching_james-legge  (James Legge 1891, public domain; Standard Ebooks CC0)
"""
import json, os, re, sys, html, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "books")
CACHE = os.path.join(ROOT, ".cache", "books")


def get(url):
    path = os.path.join(CACHE, re.sub(r"[^A-Za-z0-9._-]", "_", url.split("//", 1)[1]))
    if os.path.exists(path):
        return open(path, "rb").read()
    err = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "faith-time-build"})
            data = urllib.request.urlopen(req, timeout=90).read()
            os.makedirs(CACHE, exist_ok=True)
            open(path, "wb").write(data)
            return data
        except Exception as e:  # noqa: BLE001
            err = e
            time.sleep(1.5 * (attempt + 1))
    raise SystemExit(f"download failed: {url}: {err}")


def gj(url):
    return json.loads(get(url).decode("utf-8"))


def write(rel, obj):
    p = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))


def quran():
    info = gj("https://raw.githubusercontent.com/fawazahmed0/quran-api/1/info.json")
    rows = [{"n": c["chapter"], "name": c["name"], "en": c["englishname"], "ar": re.sub(r"^سُوْرَةُ\s*", "", c["arabicname"]),
             "v": len(c["verses"]), "rev": c["revelation"]} for c in info["chapters"]]
    assert len(rows) == 114 and sum(r["v"] for r in rows) == 6236, "unexpected Quran metadata"
    write("quran/surahs.json", rows)
    print("quran: 114 surahs")


def gita():
    base = "https://raw.githubusercontent.com/gita/gita/main/data/"
    verses, trans, chapters = gj(base + "verse.json"), gj(base + "translation.json"), gj(base + "chapters.json")
    en = {t["verse_id"]: t["description"].strip() for t in trans if t["lang"] == "english" and t["author_id"] == 16}      # Swami Sivananda
    hi = {t["verse_id"]: re.sub(r"^\s*।।[\d.]+।।\s*", "", t["description"]).replace("\xa0", " ").strip() for t in trans if t["lang"] == "hindi" and t["author_id"] == 17}  # Swami Tejomayananda
    by = {}
    for v in verses:
        sa = re.sub(r"।।[\d.]+।।", "॥", v["text"]).replace("\xa0", " ")
        sa = "\n".join(x.strip() for x in sa.split("\n") if x.strip())
        tr = "\n".join(x.strip() for x in v["transliteration"].split("\n") if x.strip())
        by.setdefault(v["chapter_number"], []).append({"n": v["verse_number"], "sa": sa, "tr": tr, "en": en.get(v["id"], ""), "hi": hi.get(v["id"], "")})
    assert len(by) == 18 and sum(len(x) for x in by.values()) == 701
    meta = {c["chapter_number"]: c for c in chapters}
    for n in range(1, 19):
        m = meta[n]
        write(f"gita/{n}.json", {"n": n, "name": {"sa": m["name"], "tr": m["name_transliterated"], "en": m["name_meaning"]}, "verses": by[n]})
    write("gita/index.json", [{"n": n, "sa": meta[n]["name"], "tr": meta[n]["name_transliterated"], "en": meta[n]["name_meaning"], "v": meta[n]["verses_count"]} for n in range(1, 19)])
    print("gita: 18 chapters, 701 verses")


RANGES = [(1, 20), (21, 32), (33, 43), (44, 59), (60, 75), (76, 89), (90, 99), (100, 115), (116, 128), (129, 145), (146, 156), (157, 166), (167, 178),
          (179, 196), (197, 208), (209, 220), (221, 234), (235, 255), (256, 272), (273, 289), (290, 305), (306, 319), (320, 333), (334, 359), (360, 382), (383, 423)]


def dhammapada():
    base = "https://raw.githubusercontent.com/suttacentral/bilara-data/published/"
    index = []
    for i, (a, b) in enumerate(RANGES, 1):
        stem = f"dhp{a}-{b}"
        files = {
            "pli": gj(f"{base}root/pli/ms/sutta/kn/dhp/{stem}_root-pli-ms.json"),
            "en": gj(f"{base}translation/en/sujato/sutta/kn/dhp/{stem}_translation-en-sujato.json"),
            "de": gj(f"{base}translation/de/sabbamitta/sutta/kn/dhp/{stem}_translation-de-sabbamitta.json"),
        }
        title = {k: re.sub(r"^\d+\.\s*", "", f.get(f"dhp{a}:0.3", "").strip()) for k, f in files.items()}
        verses = []
        for n in range(a, b + 1):
            keys = sorted((k for k in files["pli"] if re.fullmatch(rf"dhp{n}:\d+", k) and int(k.split(":")[1]) >= 1), key=lambda k: int(k.split(":")[1]))
            lines = {lang: [] for lang in files}
            for k in keys:
                if not files["en"].get(k, "").strip() and not files["de"].get(k, "").strip():
                    continue            # vagga colophon lines have no translation
                for lang, f in files.items():
                    lines[lang].append(f.get(k, "").strip())
            verses.append({"n": n, **{lang: "\n".join(x) for lang, x in lines.items()}})
        assert len(verses) == b - a + 1 and all(v["pli"] for v in verses), f"vagga {i}"
        write(f"dhammapada/{i}.json", {"n": i, "title": title, "from": a, "to": b, "verses": verses})
        index.append({"n": i, "pli": title["pli"], "en": title["en"], "de": title["de"], "from": a, "to": b})
    write("dhammapada/index.json", index)
    print("dhammapada: 26 vaggas, 423 verses")


def strip_tags(s):
    s = re.sub(r'<a [^>]*epub:type="noteref"[^>]*>.*?</a>', "", s, flags=re.S)
    s = re.sub(r"<br\s*/?>", "\n", s)
    s = re.sub(r"<[^>]+>", "", s)
    return html.unescape(re.sub(r"[ \t\r\f\v]+", " ", s))


def tao():
    src = get("https://raw.githubusercontent.com/standardebooks/laozi_tao-te-ching_james-legge/master/src/epub/text/tao-te-ching.xhtml").decode("utf-8")
    chapters = []
    for m in re.finditer(r'<section id="chapter-(\d+)" epub:type="chapter">(.*?)</section>', src, flags=re.S):
        n, body = int(m.group(1)), m.group(2)
        blocks = []
        for p in re.finditer(r'<div epub:type="z3998:poem">(.*?)</div>|<p[^>]*>(.*?)</p>', body, flags=re.S):
            if p.group(1) is not None:
                text = "\n".join(x.strip() for x in strip_tags(p.group(1)).split("\n") if x.strip())
                blocks.append({"poem": text})
            else:
                text = " ".join(strip_tags(p.group(2)).split())
                if text:
                    blocks.append({"p": text})
        chapters.append({"n": n, "blocks": blocks})
    assert [c["n"] for c in chapters] == list(range(1, 82)), "expected 81 chapters"
    write("tao/legge.json", chapters)
    print("tao: 81 chapters")


if __name__ == "__main__":
    for fn in (quran, gita, dhammapada, tao):
        fn()
    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(OUT) for f in fs)
    print(f"done: {total/1024:.0f} KB in {OUT}")
