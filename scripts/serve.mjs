// Tiny static server for local testing:  npm start  →  http://localhost:8080
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".webmanifest": "application/manifest+json", ".map": "application/json" };
const root = join(process.cwd(), "public"), port = +process.env.PORT || 8080;
// Apply the same response headers that Firebase Hosting will send (firebase.json), so a CSP mistake shows up locally.
const rules = JSON.parse(await readFile("firebase.json", "utf8")).hosting.headers
  .filter(r => r.source === "**" || r.source.startsWith("/") && !/[*{(]/.test(r.source));
const headersFor = p => Object.fromEntries(rules.filter(r => r.source === "**" || r.source === p).flatMap(r => r.headers.map(h => [h.key, h.value])));
createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  if (!extname(p) && !p.includes(".")) p += ".html";
  const file = normalize(join(root, p));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try { const data = await readFile(file); res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream", ...headersFor(p === "/index.html" ? "/" : p) }).end(data); }
  catch { res.writeHead(404).end("Not found"); }
}).listen(port, () => console.log(`http://localhost:${port}`));
