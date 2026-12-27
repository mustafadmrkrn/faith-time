// Faith & Time — admin console: signed-in admins see every registration live (Firestore onSnapshot), counts by religion, CSV export, delete.
// Access is enforced by firestore.rules (a document must exist at admins/{uid}); this page only displays what the rules allow.
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { getFirestore, collection, query, orderBy, onSnapshot, doc, getDoc, deleteDoc } from "firebase/firestore";
import { firebaseConfig, cloudConfigured } from "./firebase-config.js";

const $ = id => document.getElementById(id);
const RELIGION = { none: "No religion given", islam: "Islam", christian: "Christianity", judaism: "Judaism", hindu: "Hinduism", buddhism: "Buddhism", sikh: "Sikhism", jain: "Jainism", bahai: "Bahá'í", zoroastrian: "Zoroastrianism", eastasian: "East Asian traditions", shaman: "Shamanism & nature faiths" };
let rows = [], unsub = null;

function say(msg) { $("durum").textContent = msg; }

if (!cloudConfigured()) {
  $("giris").hidden = true;
  say("Firebase is not configured yet. Fill in src/firebase-config.js, run `npm run build`, and reload.");
} else {
  const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getFirestore(app);
  $("giris").onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(e => say("Sign-in failed: " + e.message));
  $("cikis").onclick = () => signOut(auth);

  onAuthStateChanged(auth, async user => {
    if (unsub) { unsub(); unsub = null; }
    rows = []; paint();
    $("giris").hidden = !!user; $("cikis").hidden = !user; $("panel").hidden = true;
    if (!user) { say("Sign in with the Google account that you added as an admin."); return; }
    $("uid").textContent = user.uid;
    let admin = false;
    try { admin = (await getDoc(doc(db, "admins", user.uid))).exists(); } catch { admin = false; }
    if (!admin) {
      say(`Signed in as ${user.email}, but this account is not an admin. In the Firebase console create the document admins/${user.uid} (any field), then reload.`);
      $("uidKutu").hidden = false;
      return;
    }
    $("uidKutu").hidden = true; $("panel").hidden = false; say(`Signed in as ${user.email}`);
    unsub = onSnapshot(query(collection(db, "registrations"), orderBy("createdAt", "desc")),
      snap => { rows = snap.docs.map(d => ({ id: d.id, ...d.data() })); paint(); },
      err => say("Could not read registrations: " + err.message));
  });

  $("tablo").addEventListener("click", async e => {
    const b = e.target.closest("button[data-id]");
    if (!b || !confirm("Delete this registration permanently?")) return;
    try { await deleteDoc(doc(db, "registrations", b.dataset.id)); } catch (err) { say("Delete failed: " + err.message); }
  });
}

const fmt = ts => (ts && ts.toDate ? ts.toDate() : null);
const cell = (tr, text) => { const td = document.createElement("td"); td.textContent = text ?? ""; tr.append(td); return td; };

function paint() {
  const q = $("ara").value.trim().toLowerCase();
  const shown = rows.filter(r => !q || [r.firstName, r.lastName, r.religion, r.denomination, r.language, r.id].join(" ").toLowerCase().includes(q));
  $("toplam").textContent = String(rows.length);
  const byReligion = {}, byLang = {};
  rows.forEach(r => { byReligion[r.religion] = (byReligion[r.religion] || 0) + 1; byLang[r.language] = (byLang[r.language] || 0) + 1; });
  const chip = (k, n) => { const s = document.createElement("span"); s.className = "chip"; s.textContent = `${k}: ${n}`; return s; };
  $("dinler").replaceChildren(...Object.entries(byReligion).sort((a, b) => b[1] - a[1]).map(([k, n]) => chip(RELIGION[k] || k, n)));
  $("diller").replaceChildren(...Object.entries(byLang).sort((a, b) => b[1] - a[1]).map(([k, n]) => chip(k, n)));
  $("tbody").replaceChildren(...shown.map(r => {
    const tr = document.createElement("tr"), d = fmt(r.createdAt);
    cell(tr, d ? d.toISOString().slice(0, 16).replace("T", " ") : "");
    cell(tr, r.firstName); cell(tr, r.lastName); cell(tr, r.age == null ? "" : String(r.age));
    cell(tr, RELIGION[r.religion] || r.religion); cell(tr, r.denomination); cell(tr, r.language); cell(tr, `${r.platform || ""} ${r.appVersion || ""}`.trim());
    const last = document.createElement("td"), b = document.createElement("button");
    b.textContent = "Delete"; b.className = "sil"; b.dataset.id = r.id; last.append(b); tr.append(last);
    return tr;
  }));
}
$("ara").addEventListener("input", paint);

// CSV export — cells that start with = + - @ are prefixed with ' so spreadsheets never run them as formulas.
$("csv").onclick = () => {
  const head = ["createdAt", "firstName", "lastName", "age", "religion", "denomination", "language", "platform", "appVersion", "uid"];
  const safe = v => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const lines = [head.join(",")].concat(rows.map(r => [fmt(r.createdAt)?.toISOString() ?? "", r.firstName, r.lastName, r.age, r.religion, r.denomination, r.language, r.platform, r.appVersion, r.id].map(safe).join(",")));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  a.download = `faith-time-registrations-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
