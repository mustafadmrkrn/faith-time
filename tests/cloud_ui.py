"""Cloud-registration UI test with a *fake-configured* Firebase and a dead network to Firebase (optional dev tool).
Proves: the consent box follows the age rule, the anonymous sign-up request carries no personal data, a failed upload is reported
without losing the local profile, and a failed deletion is remembered and retried.  Usage: python3 tests/cloud_ui.py"""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from e2e import handle, BASE, wait_js, ROOT

APP_JS = open(os.path.join(ROOT, "..", "public", "app.js"), encoding="utf-8").read()
assert "REPLACE_WITH_YOUR_API_KEY" in APP_JS, "build output no longer contains the placeholder key"
FAKE_JS = APP_JS.replace("REPLACE_WITH_YOUR_API_KEY", "fake-api-key-for-ui-tests")

signups, firestore_calls, errors = [], [], []
def firebase(route):
    u = route.request.url
    cors = {"access-control-allow-origin": "*"}
    if "accounts:signUp" in u:      # anonymous sign-in succeeds ...
        signups.append((u, route.request.post_data or ""))
        return route.fulfill(status=200, content_type="application/json", headers=cors, body=json.dumps(
            {"kind": "identitytoolkit#SignupNewUserResponse", "idToken": "aaa.bbb.ccc", "refreshToken": "refresh", "expiresIn": "3600", "localId": "anon-test-uid"}))
    if "accounts:lookup" in u:
        return route.fulfill(status=200, content_type="application/json", headers=cors, body=json.dumps(
            {"kind": "identitytoolkit#GetAccountInfoResponse", "users": [{"localId": "anon-test-uid", "createdAt": "1700000000000", "lastLoginAt": "1700000000000", "providerUserInfo": []}]}))
    firestore_calls.append(u)       # ... but Firestore is unreachable
    return route.fulfill(status=503, body="down")

def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1100, "height": 900}, locale="en-US", timezone_id="Europe/Istanbul")
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        page.route("**/*", handle)
        page.route("**/*.googleapis.com/**", firebase)
        page.route("**/app.js", lambda r: r.fulfill(status=200, content_type="text/javascript", body=FAKE_JS))
        page.goto(BASE); page.wait_for_selector("#profilDg[open]")

        # age rule
        page.fill("#pAd", "Ayse"); page.fill("#pSoyad", "Demir"); page.select_option("#pDin", "islam")
        page.fill("#pYas", "15")
        assert page.is_disabled("#pOnay") and not page.is_checked("#pOnay"), "consent must be unavailable under 16"
        assert "16" in page.inner_text("#pOnayNot"), page.inner_text("#pOnayNot")
        page.fill("#pYas", "34")
        assert page.is_enabled("#pOnay") and not page.is_checked("#pOnay"), "consent must be enabled, and unticked by default, from 16"
        page.check("#pOnay")
        page.click("#pKaydet")

        # failed upload: reported, profile kept
        t0 = time.time()
        while time.time() - t0 < 20 and not signups: page.wait_for_timeout(100)
        assert signups, "no anonymous sign-up request was made"
        body = signups[0][1] + signups[0][0]
        assert "Ayse" not in body and "Demir" not in body and "islam" not in body, "personal data leaked into the sign-up request"
        wait_js(page, "document.getElementById('konumMesaj').textContent.length > 0 && document.getElementById('konumMesaj').textContent !== 'Loading…'", 20000)
        msg = page.inner_text("#konumMesaj")
        print("upload failure notice:", msg)
        assert "device" in msg.lower(), msg
        prof = json.loads(page.evaluate("localStorage.getItem('ft_profil')"))
        assert prof["ad"] == "Ayse" and page.evaluate("localStorage.getItem('ft_onay')") == "1"
        assert firestore_calls, "Firestore was never contacted after sign-in"

        # deletion that cannot reach the server is remembered
        page.once("dialog", lambda d: d.accept())
        page.click("#profilAc"); page.click("#pSil")
        assert page.evaluate("localStorage.getItem('ft_profil')") is None
        wait_js(page, "localStorage.getItem('ft_sil_bekliyor') === '1'", 3000)
        t0 = time.time()
        while time.time() - t0 < 25 and "retried" not in page.inner_text("#konumMesaj"): page.wait_for_timeout(200)
        print("deletion notice:", page.inner_text("#konumMesaj"))
        assert "retried" in page.inner_text("#konumMesaj")
        assert page.evaluate("localStorage.getItem('ft_sil_bekliyor')") == "1", "pending deletion must be remembered"
        b.close()
    print("ERRORS:", errors or "none")
    return 1 if errors else 0

if __name__ == "__main__":
    sys.exit(main())
