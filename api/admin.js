// Walrath site admin API. One function: /api/admin?action=...
const crypto = require("crypto"), path = require("path");
const { github, local, Conflict } = require("./_lib/store");
const rules = require("./_lib/rules");
const env = process.env, isLocal = env.ADMIN_LOCAL === "1" && !env.VERCEL;
const configured = () => isLocal || !!(env.GITHUB_TOKEN && env.GITHUB_REPO && env.GITHUB_BRANCH && env.ADMIN_USERS && (env.ADMIN_SECRET || "").length >= 32);
const store = () => (isLocal ? (global.__st ||= local(path.resolve(__dirname, ".."))) : github(env));
const HOURS = 12;

const users = () => { try { return JSON.parse(env.ADMIN_USERS || "[]"); } catch { return []; } };
const secret = () => env.ADMIN_SECRET || (isLocal ? "local-only-local-only-local-only-x" : "");
const mac = (s) => crypto.createHmac("sha256", secret()).update(s).digest("base64url");
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const fp = (u) => mac(`pw:${u.hash}`).slice(0, 12); // changing a password signs that person out everywhere
function session(req) {
  const c = /(?:^|;\s*)wadm=([\w-]+)\.([\w-]+)/.exec(req.headers.cookie || "");
  if (!c || !secret() || !same(mac(c[1]), c[2])) return null;
  const s = JSON.parse(Buffer.from(c[1], "base64url")); if (s.exp < Date.now()) return null;
  const u = users().find((x) => x.email.toLowerCase() === s.email); return u && fp(u) === s.fp ? { email: u.email, name: u.name || u.email } : null;
}
const cookie = (v, age) => `wadm=${v}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${age}${isLocal ? "" : "; Secure"}`;
const tries = new Map();
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, Buffer.from(salt, "hex"), 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? no(e) : ok(k))));

async function body(req) {
  if (req.body !== undefined) return typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const parts = []; let n = 0; for await (const c of req) { n += c.length; if (n > 6e6) throw Object.assign(new Error("big"), { status: 413 }); parts.push(c); }
  return JSON.parse(Buffer.concat(parts).toString() || "{}");
}
module.exports = async (req, res) => {
  const send = (code, o) => { res.statusCode = code; res.setHeader("content-type", "application/json"); res.setHeader("cache-control", "no-store"); res.end(JSON.stringify(o)); };
  try {
    const q = new URL(req.url, "http://x").searchParams, a = q.get("action"), post = req.method === "POST";
    if (post && req.headers["x-walrath-admin"] !== "1") return send(403, { error: "Blocked." });
    if (!configured()) return a === "status" ? send(200, { configured: false }) : send(503, { error: "Publishing isn't set up yet." });
    if (a === "login" && post) {
      const b = await body(req), email = String(b.email || "").trim().toLowerCase(), key = `${email}|${String(req.headers["x-forwarded-for"] || "").split(",")[0]}`;
      const t = (tries.get(key) || []).filter((x) => x > Date.now() - 9e5); if (t.length >= 8) return send(429, { error: "Too many tries. Wait 15 minutes and try again." });
      const u = users().find((x) => x.email.toLowerCase() === email), [salt, hash] = (u?.hash || `${"00".repeat(16)}:${"00".repeat(64)}`).split(":");
      const good = crypto.timingSafeEqual(await scrypt(String(b.password || "").slice(0, 200), salt), Buffer.from(hash, "hex"));
      if (!u || !good) { await new Promise((r) => setTimeout(r, 700)); tries.set(key, [...t, Date.now()]); return send(401, { error: "That email and password don't match." }); }
      tries.delete(key);
      const p = Buffer.from(JSON.stringify({ email, fp: fp(u), exp: Date.now() + HOURS * 36e5 })).toString("base64url");
      res.setHeader("set-cookie", cookie(`${p}.${mac(p)}`, HOURS * 3600)); return send(200, { user: { email: u.email, name: u.name } });
    }
    if (a === "logout" && post) { res.setHeader("set-cookie", cookie("", 0)); return send(200, {}); }
    const user = session(req) || (isLocal && !users().length ? { email: "preview@local", name: "Local preview" } : null);
    if (a === "status") return send(200, { configured: true, user, local: isLocal, mail: !!(env.RESEND_API_KEY && env.FORM_FROM) });
    if (!user) return send(401, { error: "Please sign in again.", signin: true });

    if (a === "tree") return send(200, { files: (await store().list()).filter((f) => /\.html$/.test(f.path) ? rules.canRead(f.path) : /^(img|docs)\//.test(f.path) || f.path === "data/site.json" || f.path === "sitemap.xml") });
    if (a === "file") { const p = q.get("path"), ref = q.get("ref"); if (!rules.canRead(p) || (ref && !/^[\w-]{4,64}$/.test(ref))) return send(400, { error: "That file can't be opened." }); const f = await store().read(p, ref); return send(200, { path: p, sha: f.sha, content: f.buf.toString("utf8") }); }
    if (a === "files" && post) { const { paths } = await body(req); if (!Array.isArray(paths) || paths.length > 40 || !paths.every(rules.canRead)) return send(400, { error: "Those files can't be opened." }); return send(200, { files: await store().readMany(paths) }); }
    if (a === "history") { const p = q.get("path"); if (p && !rules.canRead(p)) return send(400, { error: "Unknown page." }); return send(200, { items: (await store().history(p)).map((c) => ({ id: c.id, when: c.when, admin: c.message.startsWith("[admin]"), message: c.message.split("\n")[0].replace(/^\[admin\] /, ""), by: (/Published by ([^<]+) </.exec(c.message) || [])[1] || "" })) }); }
    if (a === "upload" && post) { const b = await body(req); if (!/^(img|docs)\/uploads\//.test(b.path || "") || !rules.canWrite(b.path)) return send(400, { error: "That file name isn't allowed." }); const buf = Buffer.from(b.data || "", "base64"), bad = rules.checkUpload(b.path, buf); if (bad) return send(400, { error: bad }); return send(200, { blob: await store().blob(buf) }); }
    if (a === "publish" && post) {
      const b = await body(req), files = b.files; if (!Array.isArray(files) || !files.length || files.length > 200) return send(400, { error: "Nothing to publish." });
      const seen = new Set(), checks = [];
      for (const f of files) {
        if (!rules.canWrite(f.path) || seen.has(f.path)) return send(400, { error: "One of those files can't be changed from here." }); seen.add(f.path);
        const up = /\/uploads\//.test(f.path);
        if (f.remove) { const o = (await store().read(f.path)).buf.toString(); if (!rules.isHtml(f.path) || !o.includes('<meta name="generator" content="walrath-admin"')) return send(400, { error: "Only pages made in the admin can be deleted." }); continue; }
        if (up !== !!f.blob || (f.blob && !/^[0-9a-f]{40}$/.test(f.blob)) || (!up && typeof f.content !== "string")) return send(400, { error: "Something was missing from that change." });
        if (rules.isHtml(f.path)) { const from = f.baseSha ? f.path : f.template; if (!rules.isHtml(from || "")) return send(400, { error: "A new page needs a starting page." }); checks.push([f, from]); }
        if (f.path === "data/site.json") JSON.parse(f.content); if (f.path === "api/_lib/forms.json") { const bad = rules.checkForms(f.content); if (bad) return send(400, { error: bad }); }
      }
      const had = checks.length > 3 ? await store().readMany([...new Set(checks.map(([, from]) => from))]) : {};
      for (let i = 0; i < checks.length; i += 12) { // a menu or phone change touches every page, so compare them in groups
        const bad = (await Promise.all(checks.slice(i, i + 12).map(async ([f, from]) => rules.checkHtml(f.content, had[from]?.content ?? (await store().read(from)).buf.toString())))).find(Boolean); if (bad) return send(400, { error: bad });
      }
      const msg = String(b.message || "Site update").replace(/[\r\n]+/g, " ").slice(0, 140);
      return send(200, await store().publish(files, msg, user));
    }
    return send(404, { error: "Unknown request." });
  } catch (e) {
    if (e instanceof Conflict) return send(409, { error: "Someone else changed the same page since you started.", paths: e.paths });
    if (e instanceof SyntaxError) return send(400, { error: "That request couldn't be read." });
    console.error("admin", e.message); return send(e.status === 404 ? 404 : e.status === 413 ? 413 : 500, { error: e.status === 404 ? "That page wasn't found." : e.status === 413 ? "That file is too large." : "The server had a problem. Your draft is safe. Try again in a minute." });
  }
};
