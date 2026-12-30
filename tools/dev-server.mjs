// Local preview of the site AND the admin. Run: node tools/dev-server.mjs   then open http://localhost:5173/admin
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const root = path.resolve(import.meta.dirname, ".."), port = +(process.env.PORT || 5173);
if (process.env.ADMIN_LOCAL !== "0") process.env.ADMIN_LOCAL = "1"; else delete process.env.ADMIN_LOCAL;
const api = createRequire(import.meta.url)("../api/admin.js");
const T = { html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml", woff2: "font/woff2", mp4: "video/mp4", pdf: "application/pdf", xml: "application/xml", avif: "image/avif", bin: "application/octet-stream" };
const rulesH = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"))).headers.filter((h) => !h.has).map((h) => [new RegExp(`^${h.source}$`), h.headers]);
http.createServer((q, r) => {
  const u = decodeURIComponent(new URL(q.url, "http://x").pathname); for (const [re, hs] of rulesH) if (re.test(u)) for (const { key, value } of hs) if (!/cache-control/i.test(key)) r.setHeader(key, value.replace("; upgrade-insecure-requests", "")); if (u === "/api/admin") return api(q, r);
  if (u === "/api/form") return createRequire(import.meta.url)("../api/form.js")(q, r);
  let f = path.join(root, u); if (!f.startsWith(root) || /\/(\.|api\/|tools\/|node_modules)/.test(u)) { r.statusCode = 404; return r.end(); }
  for (const c of [f, f + ".html", path.join(f, "index.html")]) if (fs.existsSync(c) && fs.statSync(c).isFile()) { r.setHeader("content-type", T[c.split(".").pop()] || "application/octet-stream"); r.setHeader("cache-control", "no-store"); return fs.createReadStream(c).pipe(r); }
  r.statusCode = 404; r.setHeader("content-type", T.html); r.end(fs.readFileSync(path.join(root, "404.html")));
}).listen(port, "127.0.0.1", () => console.log(`Site: http://localhost:${port}   Admin: http://localhost:${port}/admin`));
