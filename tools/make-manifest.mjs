// Lists pages and photos so the admin's practice mode works without any keys. Run after adding files by hand.
import { readdirSync, statSync, writeFileSync } from "node:fs";
const out = [], walk = (d) => { for (const n of readdirSync(d || ".")) { const p = d ? `${d}/${n}` : n; if (statSync(p).isDirectory()) { if (p === "img/w" || p === "img/scene") continue; if (d || ["projects", "materials", "olympia", "blog", "img", "data"].includes(n)) walk(p); } else if (/\.(html|webp|jpe?g|png|json)$/.test(n) && (d || n.endsWith(".html"))) out.push({ path: p }); } };
walk(""); out.push({ path: "sitemap.xml" }); writeFileSync("admin/manifest.json", JSON.stringify({ files: out })); console.log(out.length, "files");
