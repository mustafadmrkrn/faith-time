# Faith & Time

Prayer times, the holy days of every religion, and sacred texts in your own language — in one glass-and-sky interface that follows the real sun and moon.

* **Religion-aware clock.** The first screen adapts to the religion chosen in the welcome form: Islamic prayer times, Christian canonical hours, Jewish zmanim, Hindu muhurtas, and a neutral sun clock for everyone else.
* **International religious calendar** (155 observances, Islam · Christianity · Judaism · Hinduism · Buddhism · Sikhism · Jainism · Bahá'í · Zoroastrianism · East-Asian traditions · shamanism & nature faiths, denominations included). Tap a day for the explanation.
* **Sacred texts in your language:** Qur'an, Bible, Tanakh, Bhagavad Gita, Dhammapada, Guru Granth Sahib, Tao Te Ching — with the original beside the translation and an automatic English fallback.
* **Day-cycle sky:** a canvas behind the glass UI computes the real position of the sun and the phase of the moon for your location, adds clouds / rain / snow from the live weather, and re-tints the whole interface (dawn · day · dusk · night). A slider previews any time of day.
* **15 languages** (tr, en, zh, hi, es, fr, ar, bn, pt, ru, ur, id, de, ja, ko), right-to-left aware.
* **Optional cloud registration** (Firebase): explicit consent, age 16+, one-tap deletion. Nothing is uploaded otherwise.
* No ads, no analytics, no third-party scripts or fonts.

## Layout

```
public/            static site (index.html, styles.css, admin.html, privacy.html, manifest, icons, books/)
  app.js, admin.js   build output (git-ignored)      fonts/   self-hosted fonts, build output (git-ignored)
src/               ES modules bundled by esbuild
  main.js            application  ·  sky.js day-cycle canvas  ·  books.js / books-data.js sacred texts
  calc.js            astronomy + calendar maths       events.js, data1-3.js  the 155 observances
  i18n.js, i18n2.js  15 languages                     cloud.js / admin.js  Firebase registration + admin console
  firebase-config.js YOUR Firebase web config goes here
scripts/           build.mjs, serve.mjs, check.mjs, build_books_data.py, make_icons.py
tests/             e2e.py (browser test, mocked APIs), rules.test.mjs (Firestore rules, needs the emulator)
firestore.rules, firebase.json, .firebaserc, capacitor.config.json, assets/icon-only.png (1024 px App Store icon)
```

## Run it

```bash
npm install
npm run check      # static checks: translations, calendar dates, sacred-text data, HTML wiring, manifest
npm start          # builds and serves http://localhost:8080 (cloud features stay off until Firebase is configured)
```

Browser test (optional, needs `pip install playwright`, Chrome and the dev server running): `python3 tests/e2e.py`.
It mocks every third-party API and walks through the welcome form, the day cycle, all seven books, 12 religions, city search and language switching.

## Firebase (registrations visible in a database)

Step by step (Turkish, with every command): **[KURULUM-TR.md](KURULUM-TR.md)**. In short:

1. Create a Firebase project and a Web app, paste its `firebaseConfig` into `src/firebase-config.js` (these values are public identifiers, not secrets).
2. Enable **Anonymous** and **Google** sign-in, create a Firestore database.
3. `npm run deploy` publishes the site, `firestore.rules` and the indexes.
4. Open `/admin`, sign in with Google, copy your UID, create the document `admins/<UID>` in the console — you now see every registration live, with counts, search and CSV export.

Data model: `registrations/{uid}` = firstName, lastName, age (16–120 or null), religion, denomination, language, consentVersion, consentAt, createdAt, updatedAt, platform, appVersion. Rules (`firestore.rules`): owners create/read/update/delete only their own document with validated fields; admins read and delete all; everything else is denied. `npm run test:rules` runs `tests/rules.test.mjs` against the Firestore emulator (needs a recent JDK).

## App Store (iOS) with Capacitor

Capacitor wraps `public/` in a native shell. You need a Mac with Xcode and a paid Apple Developer membership.

```bash
npm i @capacitor/core @capacitor/ios && npm i -D @capacitor/cli @capacitor/assets
npm run build && npx cap add ios && npx cap sync ios
npx @capacitor/assets generate --ios        # icons from assets/icon-only.png
npx cap open ios
```

Then, in Xcode / App Store Connect: set the bundle id (`capacitor.config.json` uses `com.mustafadmrkrn.faithtime` — change it **before** `cap add ios`, it cannot change once the app record exists), add `NSLocationWhenInUseUsageDescription` to Info.plist (the app asks for location only when "Use my location" is pressed), set `ITSAppUsesNonExemptEncryption` to `NO`, fill in the App Privacy answers (as I read Apple's questionnaire — confirm against its current wording: name, sensitive info / religious beliefs and user id are collected optionally, for app functionality, not for tracking; location goes to the weather and prayer-time providers), and use `https://<your-project>.web.app/privacy` as the privacy-policy URL. The in-app **Delete my data** button deletes the online record and the anonymous account, which covers Apple's account-deletion rule.

Things to know:
* Apple guideline 4.2 rejects thin web wrappers. The bundled books (works offline), religion-aware clock, calendar and sky are a start; local notifications for prayer times (`@capacitor/local-notifications`) would strengthen the case a lot and are the natural next feature.
* Do **not** enforce Firebase App Check for Firestore while the iOS build uses the web reCAPTCHA provider — a Capacitor web view cannot pass it. Leave `appCheckSiteKey` empty for the native build, or add App Attest first.
* Check that "Faith & Time" is free in App Store Connect and in trademark registers (USPTO, TÜRKPATENT, EUIPO) — I could not verify that.

## Before you go public — things only you can settle

| Topic | What to do |
|---|---|
| Privacy policy | Fill the highlighted placeholders in `public/privacy.html` (operator, address, contact, Firestore region) and have it reviewed. `npm run check` lists what is left. |
| Qur'an translations | Fetched at runtime from the public *fawazahmed0/quran-api*; every edition has its own licence (many come from tanzil.net / quranenc.com). Verify the editions you keep in `src/books-data.js` (`QURAN_ED`) for commercial/App-Store distribution, or trim the list. |
| Gita translations | The bundled English (Swami Sivananda) and Hindi (Swami Tejomayananda) texts come from a dataset labelled Unlicense, but the translations themselves may still be in copyright. Get permission or switch to a public-domain translation before shipping. |
| Dhammapada, Tao Te Ching | Bundled; Pāli root + English (Bhikkhu Sujato) + German (Sabbamitta) are CC0 via SuttaCentral; Tao Te Ching is James Legge (1891, public domain) from Standard Ebooks. |
| Bible, Tanakh, Guru Granth Sahib | Fetched live from bible.helloao.org, Sefaria and BaniDB; each text shows its translator and licence. Check their terms for commercial use. |
| Weather & prayer-time APIs | Open-Meteo (CC BY 4.0, free for non-commercial use — commercial use needs a plan), AlAdhan, Hebcal, Nominatim (1 request/second, no heavy use), MyMemory (daily character limits). Read each provider's terms before scaling up. |
| Adhan audio | `public/ezan.mp3` is not included (copyright). Add a recording you may use. |
| Dates | Calendar dates are computed astronomically and can differ by ±1 day from local announcements (known: Dussehra 2026, Holi 2026). The UI says so and offers a Hijri adjustment. |
| Translations | The 15 UI languages were written by an AI model and should be proofread by native speakers before launch. |
| Not run here | The live third-party APIs, Firebase itself and the Firestore rules emulator could not be reached from the build sandbox; the app was tested against mocked responses (see `tests/e2e.py`). Run `npm run test:rules` and test one real registration after the first deploy. |

## Credits & licences

Code: all rights reserved by the repository owner (`"license": "UNLICENSED"`). Fonts: Manrope and Amiri Quran (SIL OFL 1.1), self-hosted. Libraries: Firebase JS SDK (Apache-2.0), esbuild (MIT). Texts and data: see the table above; weather by Open-Meteo.com; prayer times by AlAdhan; Jewish times by Hebcal; geocoding by OpenStreetMap contributors (ODbL); translations of notes by MyMemory.
