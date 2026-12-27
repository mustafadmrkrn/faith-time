// Bundles src/ into public/app.js and public/admin.js, and copies the self-hosted font.
import { build, context } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const watch = process.argv.includes("--watch");
const common = {
  bundle: true, format: "iife", target: ["es2020"], minify: !watch, sourcemap: true,
  legalComments: "none", logLevel: "info", define: { __APP_VERSION__: JSON.stringify(pkg.version) }
};
const jobs = [
  { ...common, entryPoints: ["src/main.js"], outfile: "public/app.js" },
  { ...common, entryPoints: ["src/admin.js"], outfile: "public/admin.js" }
];

// Self-hosted fonts (no Google Fonts request: faster, offline-capable and GDPR-friendly):
//   Manrope (UI)  +  Amiri Quran (Arabic Uthmani script of the Quran; the system fonts on some devices join its letters wrongly).
mkdirSync("public/fonts", { recursive: true });
const manrope = "node_modules/@fontsource-variable/manrope", amiri = "node_modules/@fontsource/amiri-quran";
for (const f of readdirSync(`${manrope}/files`)) if (f.endsWith("-wght-normal.woff2")) copyFileSync(`${manrope}/files/${f}`, `public/fonts/${f}`);
const amiriKeep = ["amiri-quran-arabic-400-normal.woff2", "amiri-quran-extra-400-normal.woff2"];
for (const f of amiriKeep) copyFileSync(`${amiri}/files/${f}`, `public/fonts/${f}`);
const amiriCss = readFileSync(`${amiri}/index.css`, "utf8").split(/(?=@font-face)/).filter(b => amiriKeep.some(f => b.includes(f))).join("\n").replaceAll("./files/", "./");
writeFileSync("public/fonts/fonts.css", readFileSync(`${manrope}/index.css`, "utf8").replaceAll("./files/", "./") + "\n" + amiriCss);

if (watch) {
  for (const j of jobs) await (await context(j)).watch();
  console.log("watching…");
} else {
  await Promise.all(jobs.map(j => build(j)));
}
