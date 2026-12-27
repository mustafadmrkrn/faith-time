// Firestore security-rules tests.  Run:  npm run test:rules
// Needs the Firebase emulator (downloaded by firebase-tools on first use) and a recent JDK (firebase-tools says which version).
import { readFileSync } from "node:fs";
import { test, before, after, beforeEach } from "node:test";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp } from "firebase/firestore";

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-faith-time", firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8") } });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const as = uid => env.authenticatedContext(uid).firestore();
const nobody = () => env.unauthenticatedContext().firestore();
const profile = (extra = {}) => ({
  firstName: "Ada", lastName: "Lovelace", age: 36, religion: "none", denomination: "", language: "en",
  consentVersion: "2026-12", consentAt: serverTimestamp(), createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  platform: "web", appVersion: "1.0.0", ...extra
});
const seed = (uid, extra = {}) => env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), "registrations", uid), profile({
  consentAt: Timestamp.fromMillis(1_700_000_000_000), createdAt: Timestamp.fromMillis(1_700_000_000_000), updatedAt: Timestamp.fromMillis(1_700_000_000_000), ...extra })));
const makeAdmin = uid => env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), "admins", uid), { since: 1 }));
const reg = (db, uid) => doc(db, "registrations", uid);

test("an anonymous user can create their own valid registration", async () => {
  await assertSucceeds(setDoc(reg(as("ada"), "ada"), profile()));
});
test("age may be empty (null)", async () => {
  await assertSucceeds(setDoc(reg(as("ada"), "ada"), profile({ age: null })));
});
test("nobody can create a registration for someone else or while signed out", async () => {
  await assertFails(setDoc(reg(as("mallory"), "ada"), profile()));
  await assertFails(setDoc(reg(nobody(), "ada"), profile()));
});
test("invalid data is rejected", async () => {
  const db = as("ada");
  await assertFails(setDoc(reg(db, "ada"), profile({ age: 15 })));                    // below the cloud minimum age
  await assertFails(setDoc(reg(db, "ada"), profile({ age: 121 })));
  await assertFails(setDoc(reg(db, "ada"), profile({ age: 36.5 })));
  await assertFails(setDoc(reg(db, "ada"), profile({ religion: "pastafarian" })));
  await assertFails(setDoc(reg(db, "ada"), profile({ language: "xx" })));
  await assertFails(setDoc(reg(db, "ada"), profile({ firstName: "x".repeat(41) })));
  await assertFails(setDoc(reg(db, "ada"), profile({ isAdmin: true })));              // unknown field
  await assertFails(setDoc(reg(db, "ada"), profile({ createdAt: Timestamp.fromMillis(1) })));   // client-chosen timestamp
  const { consentAt, ...withoutConsent } = profile();
  await assertFails(setDoc(reg(db, "ada"), withoutConsent));                          // consent time is mandatory
});
test("the owner can read and update their record but not rewrite createdAt", async () => {
  await seed("ada");
  const db = as("ada");
  await assertSucceeds(getDoc(reg(db, "ada")));
  await assertSucceeds(updateDoc(reg(db, "ada"), { firstName: "Augusta", updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(reg(db, "ada"), { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(reg(db, "ada"), { firstName: "Augusta" }));             // updatedAt must be the server time
});
test("other users and visitors cannot read, update or delete it", async () => {
  await seed("ada");
  for (const db of [as("mallory"), nobody()]) {
    await assertFails(getDoc(reg(db, "ada")));
    await assertFails(updateDoc(reg(db, "ada"), { firstName: "X", updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(reg(db, "ada")));
  }
  await assertFails(getDocs(collection(as("mallory"), "registrations")));              // no listing for ordinary users
});
test("the owner can delete their record", async () => {
  await seed("ada");
  await assertSucceeds(deleteDoc(reg(as("ada"), "ada")));
});
test("an admin can list, read and delete every record but not edit them", async () => {
  await seed("ada"); await seed("bob"); await makeAdmin("boss");
  const db = as("boss");
  await assertSucceeds(getDocs(collection(db, "registrations")));
  await assertSucceeds(getDoc(reg(db, "bob")));
  await assertFails(updateDoc(reg(db, "bob"), { firstName: "X", updatedAt: serverTimestamp() }));
  await assertSucceeds(deleteDoc(reg(db, "bob")));
});
test("the admin list is private", async () => {
  await makeAdmin("boss");
  await assertSucceeds(getDoc(doc(as("boss"), "admins", "boss")));                     // may check themselves
  await assertSucceeds(getDoc(doc(as("ada"), "admins", "ada")));                       // a non-admin learns they are not one
  await assertFails(getDoc(doc(as("ada"), "admins", "boss")));
  await assertFails(getDocs(collection(as("boss"), "admins")));
  await assertFails(setDoc(doc(as("ada"), "admins", "ada"), { since: 1 }));            // no self-promotion
  await assertFails(setDoc(doc(as("boss"), "admins", "other"), { since: 1 }));
});
test("every other path is closed", async () => {
  await assertFails(setDoc(doc(as("ada"), "anything", "x"), { a: 1 }));
  await assertFails(getDoc(doc(as("ada"), "anything", "x")));
});
