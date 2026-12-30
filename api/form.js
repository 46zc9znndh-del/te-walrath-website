// Sends the site's contact forms by email. Who gets each one is set in /admin > Form emails (api/_lib/forms.json, never sent to visitors).
const site = require("../data/site.json");
let to = {}; try { to = require("./_lib/forms.json"); } catch {}
const env = process.env, hits = new Map();
const KEY = { "trucking-quote": "trucking", "soil-contact": "soil", "custom-blending-contact": "soil", "green-roof-media-contact": "soil", "stormwater-media-contact": "soil", "sand-contact": "sand", "golf-course-materials-contact": "sand", "sports-field-materials-contact": "sand", "turf-management-contact": "sand" };
const NAME = { trucking: "Trucking", soil: "Soil Technologies", sand: "Sand Products", tacoma: "Tacoma yard", gigharbor: "Gig Harbor yard", olympia: "Olympia yard", general: "General" };
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const line = (s, n) => String(s ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, n);
const mail = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/;
module.exports = async (req, res) => {
  const send = (code, o) => { res.statusCode = code; res.setHeader("content-type", "application/json"); res.setHeader("cache-control", "no-store"); res.end(JSON.stringify(o)); };
  try {
    if (req.method !== "POST") return send(405, { error: "Not allowed." });
    let host = ""; try { host = new URL(req.headers.origin || "").host; } catch {}
    if (host !== (req.headers["x-forwarded-host"] || req.headers.host)) return send(403, { error: "Blocked." });
    let b = req.body; if (b === undefined) { const p = []; let n = 0; for await (const c of req) { n += c.length; if (n > 6e4) return send(413, { error: "That message is too long." }); p.push(c); } b = Buffer.concat(p).toString(); } if (typeof b === "string") b = JSON.parse(b || "{}");
    if (b.website || !(b.took > 2500)) return send(200, { ok: true }); // robots fill the hidden box, or send faster than a person can type
    if (!env.RESEND_API_KEY || !env.FORM_FROM) return send(503, { error: "off" });
    const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0], now = Date.now(), recent = (hits.get(ip) || []).filter((t) => t > now - 6e5); if (recent.length >= 6) return send(429, { error: "off" }); if (hits.size > 5000) hits.clear(); hits.set(ip, [...recent, now]);
    const fields = (Array.isArray(b.fields) ? b.fields : []).slice(0, 14).map(([k, v]) => [line(k, 60), String(v ?? "").trim().slice(0, 5000)]).filter(([k, v]) => k && v), email = line(b.email, 200), who = line(b.name, 100);
    if (!who || !mail.test(email) || !fields.length) return send(400, { error: "Please add your name and a working email." });
    const key = Object.hasOwn(KEY, b.form) ? KEY[b.form] : Object.hasOwn(NAME, b.topic) ? b.topic : "general", yard = site.yards.find((y) => y.id === key);
    const dest = (to[key] || yard?.email || to.general || site.office.email).split(",").map((s) => s.trim()).filter((s) => mail.test(s)).slice(0, 5);
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" }, body: JSON.stringify({
      from: env.FORM_FROM, to: dest, reply_to: email, subject: `${NAME[key]} website form: ${who}`,
      text: fields.map(([k, v]) => `${k}: ${v}`).join("\n") + `\n\nSent from ${line(b.page, 120)}. Reply to this email to answer ${who}.`,
      html: `<table cellpadding="8" style="font:16px/1.5 Arial,sans-serif;border-collapse:collapse">${fields.map(([k, v]) => `<tr><td style="vertical-align:top;color:#4a5057;border-bottom:1px solid #ddd">${esc(k)}</td><td style="border-bottom:1px solid #ddd">${esc(v).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table><p style="font:14px Arial,sans-serif;color:#4a5057">Sent from ${esc(line(b.page, 120))}. Reply to this email to answer ${esc(who)}.</p>` }) });
    if (!r.ok) { console.error("form mail", r.status, key); return send(502, { error: "off" }); }
    return send(200, { ok: true });
  } catch (e) { console.error("form", e.message); return send(e instanceof SyntaxError ? 400 : 500, { error: "off" }); }
};
