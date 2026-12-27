"""End-to-end smoke test (optional dev tool).  Needs: pip install playwright, Chrome, and `npm run build` + a static server on :8080.
All third-party APIs are mocked, so no network is needed.  Usage:  python3 tests/e2e.py [outdir]"""
import json, os, re, sys, time, datetime
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/e2e"
os.makedirs(OUT, exist_ok=True)
BASE = os.environ.get("BASE", "http://localhost:8080/")
today = datetime.date.today()
days = [(today + datetime.timedelta(days=i)).isoformat() for i in range(5)]

def wait_js(page, expr, timeout=8000):
    """Poll an expression with page.evaluate (CDP, not subject to the page's CSP); wait_for_function would need 'unsafe-eval'."""
    end = time.time() + timeout / 1000
    while time.time() < end:
        if page.evaluate(expr):
            return
        page.wait_for_timeout(100)
    raise TimeoutError(expr)

def j(route, obj, status=200):
    route.fulfill(status=status, content_type="application/json", headers={"access-control-allow-origin": "*"}, body=json.dumps(obj))

def handle(route):
    u = route.request.url
    if u.startswith(BASE) or u.startswith("data:"):
        return route.continue_()
    if "geocoding-api.open-meteo.com" in u:
        if "name=zzzz" in u:
            return j(route, {"generationtime_ms": 0.3})
        return j(route, {"results": [
            {"name": "Tokyo", "latitude": 35.6895, "longitude": 139.69171, "country": "Japan", "admin1": "Tokyo", "timezone": "Asia/Tokyo"},
            {"name": "Tokyo", "latitude": 7.4, "longitude": 1.1, "country": "Nowhere", "admin1": "Tokyo"}]})
    if "open-meteo.com" in u:
        if "current=" in u:
            return j(route, {"current": {"temperature_2m": 8.4, "apparent_temperature": 6.1, "relative_humidity_2m": 71, "weather_code": int(os.environ.get("WX", "2")), "wind_speed_10m": 14},
                             "daily": {"time": days, "weather_code": [2, 3, 61, 0, 1], "temperature_2m_max": [9, 8, 7, 10, 11], "temperature_2m_min": [3, 2, 2, 4, 5]}})
        return j(route, {"timezone": "Europe/Istanbul", "daily": {"time": days[:3] + days[:0], "sunrise": [d + "T07:16" for d in days[:3]], "sunset": [d + "T17:02" for d in days[:3]]}})
    if "aladhan.com" in u:
        return j(route, {"data": {"timings": {"Fajr": "06:02", "Sunrise": "07:32", "Dhuhr": "12:20", "Asr": "14:44", "Maghrib": "17:00", "Isha": "18:27"}, "meta": {"timezone": "Europe/Istanbul"}}})
    if "hebcal.com" in u:
        return j(route, {"times": {"alotHaShachar": "05:50", "sunrise": "07:16", "chatzot": "12:09", "minchaGedola": "12:40", "sunset": "17:02", "tzeit85deg": "17:40"}})
    if "nominatim" in u:
        return j(route, [{"lat": "41.0082", "lon": "28.9784"}])
    if "mymemory" in u:
        return j(route, {"responseData": {"translatedText": "[çeviri] Test çevirisi"}, "responseStatus": 200})
    m = re.search(r"quran-api(?:@1|/1)/editions/([^/]+)/(\d+)\.json", u)
    if m:
        # Mock data only: the Arabic original is scripture text itself; translations are neutral placeholders (no copyrighted translation is stored in this repo).
        n = int(m.group(2))
        if m.group(1).startswith("ara-"):
            fatiha = ["بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ", "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ", "ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ", "مَـٰلِكِ يَوْمِ ٱلدِّينِ", "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ"]
            return j(route, {"chapter": [{"chapter": n, "verse": v + 1, "text": t} for v, t in enumerate(fatiha)]})
        return j(route, {"chapter": [{"chapter": n, "verse": v, "text": f"[{m.group(1)}] mock translation {n}:{v}"} for v in range(1, 6)]})
    if "bible.helloao.org" in u:
        if u.endswith("available_translations.json"):
            return j(route, {"translations": [
                {"id": "BSB", "name": "Berean Standard Bible", "englishName": "Berean Standard Bible", "language": "eng", "licenseUrl": "https://berean.bible/terms.htm"},
                {"id": "tur_demo", "name": "Kutsal Kitap (demo)", "englishName": "Turkish demo", "language": "tur", "licenseUrl": "https://example.org/license"}]})
        if u.endswith("books.json"):
            return j(route, {"books": [{"id": "GEN", "name": "Yaratılış", "commonName": "Genesis", "numberOfChapters": 50}, {"id": "JHN", "name": "Yuhanna", "commonName": "John", "numberOfChapters": 21}]})
        return j(route, {"chapter": {"number": 1, "content": [{"type": "heading", "content": ["Mock heading"]}, {"type": "verse", "number": 1, "content": ["Mock verse text one."]}, {"type": "verse", "number": 2, "content": [{"text": "Mock verse text two.", "poem": 1}, {"noteId": 1}]}], "footnotes": []}})
    if "sefaria.org" in u:
        return j(route, {"versions": [
            {"language": "he", "isSource": True, "versionTitle": "Miqra according to the Masorah", "license": "Public Domain", "text": ["בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃", "וְהָאָ֗רֶץ הָיְתָ֥ה תֹ֙הוּ֙ וָבֹ֔הוּ"]},
            {"language": "en", "versionTitle": "The Holy Scriptures (JPS 1917)", "license": "Public Domain", "text": ["When God began to create heaven and earth—", "the earth being unformed and void"]}]})
    if "banidb.com" in u:
        return j(route, {"page": [{"verseId": 1, "verse": {"unicode": "ੴ ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ", "gurmukhi": "<>"}, "translation": {"en": {"bdb": "[mock translation] line one"}}},
                                  {"verseId": 2, "verse": {"unicode": "ਨਿਰਭਉ ਨਿਰਵੈਰੁ"}, "translation": {"en": {"bdb": "[mock translation] line two"}}}]})
    return route.abort()

def main():
    errors = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1280, "height": 900}, locale="tr-TR", timezone_id="Europe/Istanbul", geolocation={"latitude": 41.01, "longitude": 28.97}, permissions=["geolocation"])
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        page.route("**/*", handle)
        page.goto(BASE)
        page.wait_for_selector("#profilDg[open]")
        page.screenshot(path=f"{OUT}/01_profile.png")
        assert page.is_disabled("#pOnay"), "consent must be disabled while Firebase is not configured"
        page.fill("#pAd", "Ayşe"); page.fill("#pSoyad", "Yılmaz"); page.fill("#pYas", "34")
        page.select_option("#pDin", "islam")
        page.select_option("#pMezhep", index=1)
        page.click("#pKaydet")
        wait_js(page, "document.querySelector('#vakitler li')")
        prof = json.loads(page.evaluate("localStorage.getItem('ft_profil')"))
        assert prof["ad"] == "Ayşe" and prof["din"] == "islam", prof
        assert page.evaluate("localStorage.getItem('ft_onay')") == "0"
        wait_js(page, "document.querySelector('#kMetin .kv')", 8000)
        page.wait_for_timeout(600)
        page.screenshot(path=f"{OUT}/02_islam_day.png")

        # day cycle: scrub through the day
        for name, minute in (("03_night", 180), ("04_dawn", 420), ("05_noon", 750), ("06_dusk", 1030), ("07_late", 1200)):
            page.evaluate(f"(()=>{{const s=document.getElementById('skyScrub'); s.value={minute}; s.dispatchEvent(new Event('input'));}})()")
            page.wait_for_timeout(500)
            st = page.evaluate("window.__ft.sky.getState().phase + ' ' + window.__ft.sky.getState().alt.toFixed(1)")
            print(name, minute, st)
            page.screenshot(path=f"{OUT}/{name}.png")
        page.click("#skyLive")

        # books
        names = {}
        chips = page.locator("#kitapCipler button")
        print("book chips:", chips.count())
        for i in range(chips.count()):
            chips.nth(i).click()
            wait_js(page, "document.querySelectorAll('#kMetin .kv').length > 0 || document.querySelector('#kMetin .bos')", 8000)
            page.wait_for_timeout(350)
            n = page.locator("#kMetin .kv").count()
            label = chips.nth(i).inner_text()
            names[label] = n
            print("book", label, "->", n, "rows;", (page.locator('#kMetin .bos').first.inner_text() if n == 0 else ""))
            el = page.locator("#kitapKart"); el.scroll_into_view_if_needed()
            el.screenshot(path=f"{OUT}/books_{i}.png")
        assert all(v > 0 for v in names.values()), names

        # languages
        for lang in ("ar", "ja", "en"):
            page.select_option("#dilSec", lang)
            page.wait_for_timeout(700)
            print(lang, page.evaluate("document.documentElement.dir"), page.inner_text("#tkBaslik"), "|", page.inner_text("#kBaslik"))
            if lang in ("ar", "ja"):
                page.screenshot(path=f"{OUT}/lang_{lang}.png", full_page=False)
        page.screenshot(path=f"{OUT}/08_full.png", full_page=True)

        # world city search + persistence
        page.select_option("#dilSec", "en")
        page.wait_for_timeout(400)
        assert page.inner_text("#ilce option:first-child") == "City centre", page.inner_text("#ilce option:first-child")
        page.fill("#yerAra", "Tok")
        page.wait_for_selector("#yerSonuc button", timeout=5000)
        page.screenshot(path=f"{OUT}/09_search.png", clip={"x": 0, "y": 0, "width": 1280, "height": 420})
        assert page.locator("#yerSonuc button").count() == 2
        page.click("#yerSonuc button >> nth=0")
        page.wait_for_timeout(500)
        assert page.inner_text("#yer") == "Tokyo, Japan", page.inner_text("#yer")
        saved = json.loads(page.evaluate("localStorage.getItem('ft_dunya')"))
        assert saved["ad"] == "Tokyo, Japan" and abs(float(saved["enlem"]) - 35.6895) < 1e-3 and saved["gps"] is False, saved
        page.fill("#yerAra", "zzzz"); page.wait_for_selector("#yerSonuc .yok", timeout=5000)
        page.keyboard.press("Escape"); page.wait_for_timeout(100)
        assert page.is_hidden("#yerSonuc")
        page.reload(); wait_js(page, "document.querySelector('#vakitler li')")
        assert page.inner_text("#yer") == "Tokyo, Japan"
        page.select_option("#il", "Ankara"); page.wait_for_timeout(500)
        assert page.evaluate("localStorage.getItem('ft_dunya')") is None
        assert page.inner_text("#yer") == "Ankara"

        # every religion gets its own first clock screen (6 slots, distinct labels)
        seen = {}
        for din in ("islam", "christian", "judaism", "hindu", "buddhism", "sikh", "jain", "bahai", "zoroastrian", "eastasian", "shaman", "none"):
            page.evaluate("d => localStorage.setItem('ft_profil', JSON.stringify({ad:'A', soyad:'B', yas:'30', din:d, mezhep:''}))", din)
            page.reload(); wait_js(page, "document.querySelectorAll('#vakitler li').length >= 5", 8000)
            labels = page.eval_on_selector_all("#vakitler li", "els => els.map(e => e.innerText.split('\\n')[0])")
            seen[din] = labels
            print(din, len(labels), labels)
            assert len(labels) in (5, 6), (din, labels)
            if din in ("islam", "judaism", "hindu"):
                page.screenshot(path=f"{OUT}/clock_{din}.png", clip={"x": 0, "y": 180, "width": 1280, "height": 500})
        assert len({tuple(v) for v in seen.values()}) >= 4, seen

        # delete my data
        page.once("dialog", lambda d: d.accept())
        page.click("#profilAc"); page.click("#pSil")
        page.wait_for_timeout(400)
        assert page.evaluate("localStorage.getItem('ft_profil')") is None
        b.close()
    print("ERRORS:", errors if errors else "none")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
