// Firebase Web app configuration for Faith & Time.
//
// How to fill this in (Firebase console → Project settings → General → Your apps → Web app → "SDK setup and configuration"):
// paste the values of `firebaseConfig` below. They are public identifiers, NOT secrets —
// who can read or write what is decided by firestore.rules, not by hiding these values.
//
// While apiKey still starts with "REPLACE", the app runs in "local-only" mode:
// everything works, profiles just stay on the device and are never uploaded.
export const firebaseConfig = {
  apiKey: "REPLACE_WITH_YOUR_API_KEY",
  authDomain: "faith-time.firebaseapp.com",
  projectId: "faith-time",
  storageBucket: "faith-time.firebasestorage.app",
  messagingSenderId: "REPLACE_WITH_SENDER_ID",
  appId: "REPLACE_WITH_APP_ID"
};

// Optional: reCAPTCHA v3 site key for Firebase App Check (recommended before a public launch;
// it makes it much harder for scripts to create fake registrations). Leave "" to disable.
export const appCheckSiteKey = "";

export const cloudConfigured = () =>
  typeof firebaseConfig.apiKey === "string" && firebaseConfig.apiKey.length > 10 && !firebaseConfig.apiKey.startsWith("REPLACE");
