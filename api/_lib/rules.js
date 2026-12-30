// What the admin may change. Everything else in the project is off limits, even with a valid login.
const HTML = /^(?:(?:projects|materials|olympia|blog)\/)?[a-z0-9][a-z0-9-]*\.html$/;
const OK = [HTML, /^data\/site\.json$/, /^sitemap\.xml$/, /^api\/_lib\/forms\.json$/, /^img\/uploads\/[a-z0-9][a-z0-9-]*\.(?:webp|jpg|png)$/, /^docs\/uploads\/[a-z0-9][a-z0-9-]*\.pdf$/];
const canWrite = (p) => typeof p === "string" && p.length < 160 && OK.some((r) => r.test(p));
const canRead = (p) => canWrite(p);
const isHtml = (p) => HTML.test(p);
const scripts = (s) => s.match(/<script\b[\s\S]*?<\/script\s*>/gi) || [];
const decode = (s) => s.replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff))).replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Math.min(+d, 0x10ffff))).replace(/&(tab|newline);/gi, "").replace(/&colon;/gi, ":");
// pages may not gain code: scripts must already exist in the page (or the page it was copied from)
function checkHtml(html, old) {
  if (html.length > 1.5e6) return "This page is too large to save.";
  if (!/^\s*<!doctype html>/i.test(html) || !/<main[\s>]/.test(html) || !/<\/main>/.test(html) || !/<\/html>\s*$/.test(html)) return "The page looks incomplete, so it was not saved.";
  const had = new Set(scripts(old));
  for (const s of scripts(html)) {
    if (had.has(s)) continue;
    const ld = /^<script type="application\/ld\+json">([\s\S]*)<\/script>$/.exec(s);
    if (ld) { try { JSON.parse(ld[1]); continue; } catch {} }
    return "Code can't be added to a page from here.";
  }
  const rest = html.replace(/<script\b[\s\S]*?<\/script\s*>/gi, "");
  if (/<script/i.test(rest)) return "Code can't be added to a page from here.";
  for (const tag of rest.replace(/<!--[\s\S]*?-->/g, "").match(/<[a-z](?:"[^"]*"|'[^']*'|[^>"'])*>/gi) || []) {
    if (/^<(iframe|object|embed|base)\b/i.test(tag) && !old.includes(tag)) return "That kind of embed isn't allowed.";
    for (const h of tag.match(/[\s"'/]on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi) || []) if (h.slice(1) !== 'onsubmit="return false"') return "Code can't be added to a page from here.";
    for (const m of tag.matchAll(/\b(?:href|src|action|formaction|xlink:href)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi)) if (/^(?:javascript|vbscript|data:text)/i.test(decode(m[1].replace(/^["']|["']$/g, "")).replace(/[\s\u0000-\u001f]/g, ""))) return "That link type isn't allowed.";
  }
  return null;
}
function checkUpload(path, b) {
  const x = path.split(".").pop();
  const ok = x === "webp" ? b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP" : x === "png" ? b.slice(0, 4).toString("hex") === "89504e47" : x === "jpg" ? b.slice(0, 3).toString("hex") === "ffd8ff" : x === "pdf" ? b.slice(0, 5).toString() === "%PDF-" : false;
  return ok ? null : "That file doesn't match its type.";
}
const KEYS = ["trucking", "soil", "sand", "tacoma", "gigharbor", "olympia", "general"];
function checkForms(s) { const o = JSON.parse(s); return o && typeof o === "object" && Object.entries(o).every(([k, v]) => KEYS.includes(k) && typeof v === "string" && v.split(",").every((x) => !x.trim() || /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/.test(x.trim()))) ? null : "One of those form emails doesn't look right."; }
module.exports = { checkForms, canWrite, canRead, isHtml, checkHtml, checkUpload };
