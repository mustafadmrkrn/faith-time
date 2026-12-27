// Faith & Time — optional cloud registration (Firebase Auth anonymous + Firestore).
// Nothing here runs unless the person ticks the consent box and the Firebase config is filled in.
import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously, deleteUser } from "firebase/auth";
import { initializeFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { firebaseConfig, cloudConfigured, appCheckSiteKey } from "./firebase-config.js";

export const CONSENT_VERSION = "2026-12";
export const MIN_CLOUD_AGE = 16;
export const cloudReady = cloudConfigured;

let app, auth, db;
async function init() {
  if (app) return;
  app = initializeApp(firebaseConfig);
  if (appCheckSiteKey) {
    const { initializeAppCheck, ReCaptchaV3Provider } = await import("firebase/app-check");
    initializeAppCheck(app, { provider: new ReCaptchaV3Provider(appCheckSiteKey), isTokenAutoRefreshEnabled: true });
  }
  auth = getAuth(app);
  // Long-polling auto-detect keeps Firestore working inside iOS/Android web views and behind strict proxies.
  db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
}

async function currentUser() {
  await init();
  await auth.authStateReady();
  return auth.currentUser || (await signInAnonymously(auth)).user;
}

// profile: {ad, soyad, yas, din, mezhep}
export async function saveRegistration(profile, language) {
  if (!cloudConfigured()) throw new Error("Firebase is not configured (see src/firebase-config.js)");
  const u = await currentUser();
  const ref = doc(db, "registrations", u.uid);
  const age = profile.yas === "" || profile.yas == null ? null : Math.round(Number(profile.yas));
  const data = {
    firstName: (profile.ad || "").slice(0, 40),
    lastName: (profile.soyad || "").slice(0, 40),
    age,
    religion: profile.din || "none",
    denomination: profile.mezhep || "",
    language,
    consentVersion: CONSENT_VERSION,
    platform: (typeof window !== "undefined" && window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform()) || "web",
    appVersion: typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : ""
  };
  const snap = await getDoc(ref);
  if (snap.exists()) {
    // A newer consent text means a fresh consent: record when it was given.
    const renewed = snap.data().consentVersion !== CONSENT_VERSION ? { consentAt: serverTimestamp() } : {};
    await updateDoc(ref, { ...data, ...renewed, updatedAt: serverTimestamp() });
  }
  else await setDoc(ref, { ...data, consentAt: serverTimestamp(), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

// Removes the registration document and the anonymous account behind it (GDPR / App Store account deletion).
export async function deleteRegistration() {
  if (!cloudConfigured()) return;
  await init();
  await auth.authStateReady();
  const u = auth.currentUser;
  if (!u) return;
  try { await deleteDoc(doc(db, "registrations", u.uid)); } catch (e) { if (e.code !== "not-found") throw e; }
  try { await deleteUser(u); } catch { /* the account vanishes with the next sign-out anyway */ }
}
