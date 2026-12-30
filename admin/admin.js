(() => {
"use strict";
/* ---------- small helpers ---------- */
const h = (t, a = {}, ...kids) => { const n = document.createElement(t); for (const [k, v] of Object.entries(a || {})) { if (v === false || v == null) continue; if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (k === "value") n.value = v; else if (k === "checked") n.checked = !!v; else n.setAttribute(k, v === true ? "" : v); } n.append(...kids.flat(9).filter((x) => x !== false && x != null)); if (t === "textarea" && a.value != null) n.value = a.value; return n; };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
// lets every screen pass lists and "only if" parts straight in
const RC = Element.prototype.replaceChildren; Element.prototype.replaceChildren = function (...k) { return RC.apply(this, k.flat(9).filter((x) => x !== false && x != null && x !== "")); };
const app = $("#app"), sleep = (n) => new Promise((r) => setTimeout(r, n));
const debounce = (f, n) => { let t; const g = (...a) => { clearTimeout(t); t = setTimeout(() => { t = null; f(...a); }, n); }; g.now = () => { if (t) { clearTimeout(t); t = null; f(); } }; return g; };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plain = (s) => new DOMParser().parseFromString(`<body>${s}`, "text/html").body.textContent;
const slug = (s) => s.toLowerCase().replace(/&/g, " and ").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
function toast(msg, kind = "", act) { const t = h("div", { class: `toast ${kind}` }, h("span", {}, msg), act && h("button", { type: "button", onclick: () => { t.remove(); act[1](); } }, act[0])); $$("#toasts .toast:not(:has(progress))").forEach((o) => o.remove()); $("#toasts").append(t); setTimeout(() => t.remove(), kind === "bad" ? 9000 : 5200); }
function dialog(title, content, buttons, wide) {
  return new Promise((ok) => {
    const close = (v) => { d.close(); d.remove(); ok(v); };
    const d = h("dialog", { class: `dlg ${wide ? "wide" : ""}`, "aria-label": title, oncancel: (e) => { e.preventDefault(); close(null); } }, h("header", {}, h("h2", {}, title), h("button", { class: "x", type: "button", "aria-label": "Close", onclick: () => close(null) }, "×")), h("div", { class: "dlg-body" }, content), buttons && h("footer", {}, buttons.map(([t, v, c]) => h("button", { type: "button", class: `btn ${c || ""}`, onclick: async (e) => { const r = typeof v === "function" ? await v(e.target) : v; if (r !== undefined) close(r); } }, t))));
    d.done = close; document.body.append(d); d.showModal();
  });
}
const confirmBox = (title, text, yes, cls = "primary") => dialog(title, h("p", {}, text), [["Cancel", null], [yes, true, cls]]);
window.WA = { h, toast };

/* ---------- drafts live in this browser until published ---------- */
let DB; const S = { configured: false, user: null, files: new Map(), cache: new Map(), drafts: new Map(), ups: new Map(), url: new Map() };
const idb = (mode, fn) => new Promise((ok, no) => { const t = DB.transaction("kv", mode), r = fn(t.objectStore("kv")); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || new Error("storage")); });
async function openDB() {
  DB = await new Promise((ok, no) => { const r = indexedDB.open(S.configured ? "walrath-admin" : "walrath-admin-demo", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const keys = await idb("readonly", (s) => s.getAllKeys()), vals = await idb("readonly", (s) => s.getAll());
  keys.forEach((k, i) => (k.startsWith("d:") ? S.drafts.set(k.slice(2), vals[i]) : k.startsWith("u:") && S.ups.set(k.slice(2), vals[i].buf ? new Blob([vals[i].buf], { type: vals[i].type }) : vals[i])));
}
async function putDraft(path, content, extra = {}) {
  const old = S.drafts.get(path), src = S.cache.get(path), d = { content, baseSha: old ? old.baseSha : src?.sha || null, at: Date.now(), ...(old?.template ? { template: old.template } : {}), ...extra };
  if (src && content === src.content && !d.remove) return dropDraft(path);
  S.drafts.set(path, d); bar(); try { await idb("readwrite", (s) => s.put(d, "d:" + path)); } catch { toast("This browser is out of space, so the draft may not be kept. Publish soon.", "bad"); }
}
async function dropDraft(path) { S.drafts.delete(path); bar(); try { await idb("readwrite", (s) => s.delete("d:" + path)); } catch {} }
async function putUp(path, blob) { // Safari can't always keep files in its storage, so keep the raw bytes, and never lose the edit if that fails
  S.ups.set(path, blob); try { const buf = await blob.arrayBuffer(); await idb("readwrite", (s) => s.put({ buf, type: blob.type }, "u:" + path)); } catch { toast("This photo is in your draft, but this browser may not keep it if you close the page. Publish soon.", "bad"); } }
const upUrl = (p) => { if (!S.ups.has(p)) return null; if (!S.url.has(p)) S.url.set(p, URL.createObjectURL(S.ups.get(p))); return S.url.get(p); };
const uploadsIn = (s) => [...new Set(s.match(/(?:img|docs)\/uploads\/[a-z0-9-]+\.[a-z]+/g) || [])];

/* ---------- server ---------- */
async function api(action, o = {}) {
  const u = `/api/admin?action=${action}${o.q ? "&" + new URLSearchParams(o.q) : ""}`;
  let r; try { r = await fetch(u, o.body ? { method: "POST", headers: { "content-type": "application/json", "x-walrath-admin": "1" }, body: JSON.stringify(o.body) } : {}); } catch { throw new Error("No connection. Your draft is safe. Check the internet and try again."); }
  const j = await r.json().catch(() => ({ error: "The server didn't answer properly. Try again in a minute." }));
  if (r.status === 401 && j.signin) { S.user = null; await signIn(true); return api(action, o); }
  if (!r.ok) throw Object.assign(new Error(j.error || "Something went wrong."), { status: r.status, paths: j.paths }); return j;
}
async function loadTree() { const { files } = S.configured ? await api("tree") : await fetch("/admin/manifest.json").then((r) => r.json()); S.files = new Map(files.map((f) => [f.path, f])); }
async function source(path) {
  if (S.cache.has(path)) return S.cache.get(path); let f;
  if (S.configured) f = await api("file", { q: { path } });
  else { const r = await fetch("/" + path.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "")); if (!r.ok) throw new Error("That page couldn't be opened."); f = { sha: null, content: await r.text() }; }
  S.cache.set(path, { sha: f.sha, content: f.content }); return S.cache.get(path);
}
async function warm(paths) { // fetch many pages in one go instead of one by one
  if (!S.configured) return; const need = paths.filter((p) => !S.cache.has(p) && !(S.drafts.get(p)?.template)), parts = []; if (need.length < 2) return; for (let i = 0; i < need.length; i += 30) parts.push(need.slice(i, i + 30));
  await Promise.all(parts.map(async (p) => { try { const { files } = await api("files", { body: { paths: p } }); for (const [k, f] of Object.entries(files)) if (!S.cache.has(k)) S.cache.set(k, f); } catch {} }));
}
async function read(path) { const d = S.drafts.get(path); if (d && !d.remove) { if (!d.template && !S.cache.has(path)) await source(path).catch(() => {}); return d.content; } return (await source(path)).content; }
const site = async () => JSON.parse(await read("data/site.json"));
const saveSite = async (o) => { await source("data/site.json"); await putDraft("data/site.json", JSON.stringify(o, null, 2) + "\n"); };

/* ---------- pages ---------- */
const NAMES = { "index.html": "Home", "about.html": "About Us", "trucking.html": "Trucking", "specialty-materials.html": "Specialty Materials", "soil.html": "Soil Technologies", "sand.html": "Sand Products", "supply.html": "Landscape Supply", "nursery.html": "Nursery", "contact.html": "Contact", "join.html": "Careers", "order.html": "Order Now", "accounts.html": "Accounts", "blog.html": "Blog", "olympia/index.html": "Olympia catalog" };
const MAIN = ["index.html", "about.html", "trucking.html", "specialty-materials.html", "soil.html", "sand.html", "supply.html", "nursery.html", "order.html", "join.html", "contact.html"];
const nice = (p) => NAMES[p] || p.split("/").pop().replace(".html", "").replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
const titleOf = (src, p) => NAMES[p] || plain((/<title>([\s\S]*?)<\/title>/.exec(src) || [])[1] || "").split(" | ")[0] || nice(p);
const pages = () => [...new Set([...S.files.keys(), ...S.drafts.keys()])].filter((p) => p.endsWith(".html") && !p.startsWith("admin/") && !S.drafts.get(p)?.remove);
function groups() {
  const all = pages().sort(), g = { "Main pages": MAIN.filter((p) => all.includes(p)), "Services": [], "Projects": [], "Blog": [], "Other pages": [], "Material pages": [] };
  for (const p of all) if (!MAIN.includes(p)) (/^projects\//.test(p) ? g.Projects : /^blog/.test(p) ? g.Blog : /^(materials|olympia)\//.test(p) ? g["Material pages"] : /(media|blending|materials|management)\.html$/.test(p) ? g.Services : g["Other pages"]).push(p);
  return Object.entries(g).filter(([, v]) => v.length);
}
const mainAt = (s) => { const m = /<main[^>]*>/.exec(s), e = s.lastIndexOf("</main>"); return [m.index + m[0].length, e]; };
const inner = (s) => { const [a, b] = mainAt(s); return s.slice(a, b); };
const compose = (s, m) => { const [a, b] = mainAt(s); return s.slice(0, a) + m + s.slice(b); };
const dirOf = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/") + 1) : "");
const rel = (from, to) => "../".repeat(dirOf(from).split("/").length - 1) + to; // folders are one level deep
const abs = (from, u) => { if (/^(https?:|tel:|mailto:|#|data:|blob:)/.test(u)) return u; return new URL(u, `http://x/${dirOf(from)}`).pathname.slice(1) + (u.includes("#") ? "#" + u.split("#")[1] : ""); };
function onMain(src, fn) { const d = new DOMParser().parseFromString(`<!DOCTYPE html><body><main>${inner(src)}</main>`, "text/html"), m = d.querySelector("main"); return fn(m, d) === false ? src : compose(src, m.innerHTML); }
async function every(fn, note) { // run a change across all pages; only changed pages become drafts
  const all = pages(); let n = 0, done = 0; const t = h("div", { class: "toast" }, h("span", {}, note || "Checking every page…"), h("progress", { max: all.length, value: 0 })); $("#toasts").append(t);
  await warm(all); const work = [...all]; await Promise.all(Array.from({ length: 8 }, async () => { for (let p; (p = work.pop()); ) { const s = await read(p), o = await fn(s, p); if (o && o !== s) { await putDraft(p, o); n++; } t.lastChild.value = ++done; } })); t.remove(); return n;
}
// swap wording everywhere a visitor could see it, without touching code
function swap(src, from, to, loose) {
  if (!from) return src; const E = { "&rsquo;": "’", "&lsquo;": "‘", "&ldquo;": "“", "&rdquo;": "”", "&mdash;": "—", "&ndash;": "–", "&middot;": "·", "&reg;": "®", "&amp;": "&", "&quot;": '"', "&nbsp;": " ", "&copy;": "©" };
  const rx = new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/['’]/g, "['’]"), loose ? "gi" : "g"), dec = (s) => s.replace(/&[a-z]+;/g, (m) => E[m] || m), go = (s) => { const d = dec(s); rx.lastIndex = 0; return rx.test(d) ? esc(d.replace(rx, () => to)).replace(/&amp;(#?\w+;)/g, "&$1") : s; };
  return src.replace(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>)|(<[^>]+>)|([^<]+)/g, (m, code, tag, text) => code ? (/ld\+json/.test(code) ? code.replace(rx, () => JSON.stringify(to).slice(1, -1)) : code) : tag ? tag.replace(/\b(alt|content|title|aria-label)="([^"]*)"/g, (x, k, v) => `${k}="${go(v)}"`) : go(text));
}
const getHead = (s) => ({ title: plain((/<title>([\s\S]*?)<\/title>/.exec(s) || [])[1] || ""), desc: plain((/<meta name="description" content="([^"]*)"/.exec(s) || [])[1] || "") });
function setHead(s, { title, desc, canon, image }) {
  const put = (re, v) => { s = s.replace(re, (_, a, b) => a + esc(v) + b); };
  if (title != null) { put(/(<title>)[\s\S]*?(<\/title>)/, title); put(/(<meta property="og:title" content=")[^"]*(")/, title); }
  if (desc != null) { put(/(<meta name="description" content=")[^"]*(")/, desc); put(/(<meta property="og:description" content=")[^"]*(")/, desc); }
  if (canon) put(/(<link rel="canonical" href=")[^"]*(")/, canon); if (image) put(/(<meta property="og:image" content=")[^"]*(")/, image); return s;
}

/* ---------- frame + layout ---------- */
const NAV = [["home", "Home"], "Content", ["pages", "Pages"], ["products", "Products"], ["photos", "Photos"], ["faq", "Delivery questions"], ["rentals", "Equipment rental"], ["docs", "Documents"], ["reviews", "Reviews"], "Company", ["news", "Announcement"], ["places", "Locations and hours"], ["team", "Team contacts"], ["jobs", "Careers"], "Site", ["add", "Add a page or post"], ["menu", "Menu"], ["guide", "Question guide"], ["find", "Find and replace"], ["forms", "Form emails"], ["connect", "Tracking and email list"], ["history", "History"], ["help", "Help"]];
let body, topR;
function shell() {
  body = h("main", { class: "view", id: "view" }); topR = h("div", { class: "top-r" });
  app.replaceChildren(h("div", { class: "layout" }, h("nav", { class: "side", "aria-label": "Admin" }, h("a", { class: "brand", href: "#home" }, h("img", { src: "/img/brand/walrath-logo-outline.webp", alt: "Walrath" }), h("span", {}, "Website admin")), NAV.map((x) => (typeof x === "string" ? h("b", { class: "grp" }, x) : h("a", { href: `#${x[0]}`, "data-k": x[0] }, x[1])))),
    h("div", { class: "col" }, h("header", { class: "top" }, h("button", { type: "button", class: "btn sm burger", onclick: () => $(".layout").classList.toggle("open") }, "Menu"), h("div", { class: "crumbs", id: "crumbs" }), topR), !S.configured && h("p", { class: "demo" }, h("b", {}, "Practice mode. "), "Try anything you like. Publishing isn't switched on yet, so nothing here can change the real site."), body)));
  bar();
}
function bar() {
  if (!topR) return; const n = S.drafts.size;
  topR.replaceChildren(h("span", { class: "saved" }, n ? "Draft saved on this computer" : "No unpublished changes"), h("button", { type: "button", class: "btn primary", disabled: !n, onclick: review }, n ? `Review and publish (${n})` : "Review and publish"), S.user && !S.local && h("button", { type: "button", class: "btn sm", onclick: async () => { await api("logout", { body: {} }); location.reload(); } }, "Sign out"));
}
const crumbs = (...x) => $("#crumbs").replaceChildren(...x.map((c, i) => (c.href ? h("a", { href: c.href }, c.t) : h("span", {}, c.t || c))).flatMap((n, i) => (i ? [h("i", {}, "/"), n] : [n])));
const head = (t, sub, ...r) => h("div", { class: "vh" }, h("div", {}, h("h1", {}, t), sub && h("p", {}, sub)), r.length ? h("div", { class: "vh-r" }, r) : null);
const field = (label, input, hint) => { const id = input.id ||= "f" + Math.random().toString(36).slice(2, 8); return h("div", { class: "fld" }, h("label", { for: id }, label), hint && h("small", {}, hint), input); };
const inp = (value, a = {}) => h(a.rows ? "textarea" : "input", { type: a.rows ? null : "text", ...a, value: value ?? "" });

/* ---------- sign in ---------- */
function signIn(again) {
  return new Promise((ok) => {
    const e = inp("", { type: "email", autocomplete: "username", required: true }), p = inp("", { type: "password", autocomplete: "current-password", required: true }), err = h("p", { class: "err", role: "alert" }), b = h("button", { class: "btn primary big" }, "Sign in");
    const f = h("form", { class: "login", onsubmit: async (ev) => { ev.preventDefault(); b.disabled = true; err.textContent = ""; try { const r = await fetch("/api/admin?action=login", { method: "POST", headers: { "content-type": "application/json", "x-walrath-admin": "1" }, body: JSON.stringify({ email: e.value, password: p.value }) }), j = await r.json(); if (!r.ok) throw new Error(j.error); S.user = j.user; box.remove(); ok(); } catch (x) { err.textContent = x.message; b.disabled = false; p.value = ""; p.focus(); } } }, h("img", { src: "/img/brand/walrath-logo-outline.webp", alt: "Walrath" }), h("h1", {}, again ? "Please sign in again" : "Website admin"), again && h("p", {}, "Your unpublished changes are safe."), field("Email", e), field("Password", p), err, b, h("p", { class: "hint" }, "Forgot your password? Contact Nautilus Digital."));
    const box = h("div", { class: "login-wrap" }, f); document.body.append(box); e.focus();
  });
}

/* ---------- home ---------- */
const V = {};
V.home = async () => {
  crumbs("Home"); const go = (t, d, k) => h("a", { class: "job", href: `#${k}` }, h("b", {}, t), h("span", {}, d));
  const words = { products: "material bark soil rock price stock", places: "phone address email hours yard map", jobs: "career hiring driver", news: "banner holiday closed sale", faq: "delivery faq answer", team: "contact person staff", connect: "google analytics klaviyo newsletter pixel", forms: "contact quote inbox", docs: "pdf spec download", rentals: "excavator deere machine", guide: "help start", reviews: "stars testimonial", photos: "picture image blurry", add: "new project blog post", history: "undo restore", menu: "navigation" };
  const hits = h("div", { class: "pgs" }), find = inp("", { type: "search", placeholder: "Search: hours, bark, jobs, trucking…", "aria-label": "Search the admin", oninput: () => { const q = find.value.toLowerCase().trim(); if (q.length < 2) return hits.replaceChildren(); const L = [...NAV.filter((x) => Array.isArray(x) && x[0] !== "home" && (x[1] + " " + (words[x[0]] || "")).toLowerCase().includes(q)).map(([k, t]) => [`#${k}`, t]), ...pages().filter((p) => !p.startsWith("olympia/") && (nice(p) + " " + p).toLowerCase().includes(q)).map((p) => { const m = /^materials\/(.+)\.html$/.exec(p); return [m ? `#products/${m[1]}` : `#edit/${p}`, nice(p)]; })].slice(0, 9); hits.replaceChildren(...(L.length ? L.map(([u, t]) => h("a", { href: u }, h("b", {}, t))) : [h("p", { class: "hint" }, "Nothing by that name.")])); } });
  const recent = [...S.drafts.entries()].sort((a, b) => b[1].at - a[1].at).slice(0, 6);
  body.replaceChildren(head(S.user?.name && !S.local ? `Hi ${S.user.name.split(" ")[0]}. What would you like to change?` : "What would you like to change?", "Nothing goes live until you press Review and publish."),
    h("div", { class: "quick" }, find, hits), h("div", { class: "jobs" }, go("Change words or photos", "Pick a page, then tap anything on it.", "pages"), go("Update a product", "Name, photo, description, and which yards sell it.", "products"), go("Post an announcement", "Holiday hours, closures or a sale, at the top of every page.", "news"), go("Update a phone number or hours", "Change it once and it updates everywhere.", "places"), go("Update job openings", "Add, edit, hide or remove a job.", "jobs"), go("Add a project or blog post", "Fill in a short form. The page is built for you.", "add"), go("Check photo quality", "Find photos that are small or blurry, and fix them.", "photos"), go("Undo something", "Bring back an earlier version of any page.", "history")),
    recent.length ? h("section", { class: "card" }, h("h2", {}, "Changes you haven't published"), h("ul", { class: "list" }, recent.map(([p, d]) => h("li", {}, p.endsWith(".html") && !d.remove ? h("a", { href: `#edit/${p}` }, nice(p)) : h("span", {}, p === "data/site.json" ? "Site details" : nice(p)), h("small", {}, d.remove ? "Will be deleted" : new Date(d.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })))))) : null);
};
V.pages = async () => {
  crumbs("Pages"); const list = h("div", {}), s = inp("", { type: "search", placeholder: "Search pages", "aria-label": "Search pages", oninput: () => draw() });
  const draw = () => list.replaceChildren(...groups().map(([g, ps]) => { const m = ps.filter((p) => (nice(p) + p).toLowerCase().includes(s.value.toLowerCase())); if (!m.length) return ""; const L = h("div", { class: "pgs" }, m.map((p) => h("a", { href: `#edit/${p}` }, h("b", {}, nice(p)), S.drafts.has(p) && h("span", { class: "tag" }, "Changed")))); return g === "Material pages" && !s.value ? h("details", { class: "pg" }, h("summary", {}, `${g} (${m.length})`), L) : h("section", { class: "pg" }, h("h2", {}, g), L); }));
  body.replaceChildren(head("Pages", "Pick a page to edit.", h("a", { class: "btn", href: "#add" }, "Add a page")), s, list); draw();
};

/* ---------- the editor ---------- */
let ED = null;
const STRIP = ["data-adm-hover", "data-adm-sel", "data-adm-item", "contenteditable", "spellcheck", "data-adm-ghost"];
function frameHtml(src, path, live) {
  let s = live ? src : src.replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, "");
  s = s.replace(/<head>/, `<head><base href="${location.origin}/${dirOf(path)}">`); if (!live) s = s.replace("<head>", `<head><meta http-equiv="Content-Security-Policy" content="script-src 'none'; frame-src 'none'; object-src 'none'">`).replace("</head>", '<link rel="stylesheet" href="/admin/frame.css?v=3"></head>'); // Safari drops taps in a frame that bans all scripts, so only the page's own are banned
  if (live) for (const u of uploadsIn(s)) if (upUrl(u)) s = s.replace(new RegExp(`(?:\\.\\./)*${u.replace(/[.]/g, "\\.")}`, "g"), upUrl(u));
  return s;
}
function showUps(root, path) { for (const i of root.querySelectorAll("img")) { const s = i.getAttribute("src") || "", u = upUrl(abs(path, s)); if (u) { i.setAttribute("data-adm-src", s); i.setAttribute("data-adm-set", i.getAttribute("srcset") || ""); i.removeAttribute("srcset"); i.src = u; } } }
function serial(main) {
  const c = main.cloneNode(true); for (const e of c.querySelectorAll("*")) { for (const a of STRIP) if (e.hasAttribute(a)) e.removeAttribute(a); if (e.hasAttribute("data-adm-src")) { e.setAttribute("src", e.getAttribute("data-adm-src")); const s = e.getAttribute("data-adm-set"); if (s) e.setAttribute("srcset", s); e.removeAttribute("data-adm-src"); e.removeAttribute("data-adm-set"); } }
  return c.innerHTML;
}
const loadFrame = (f, html) => new Promise((ok) => { f.onload = () => ok(f.contentDocument); f.srcdoc = html; });
// what shape each photo spot really is, on a computer and on a phone
async function measure(src, path, width) {
  const f = h("iframe", { class: "ghost", sandbox: "allow-same-origin", style: `width:${width}px;height:${width > 500 ? 900 : 844}px`, tabindex: -1, "aria-hidden": true }); document.body.append(f);
  try { const d = await loadFrame(f, frameHtml(src, path)); const w = f.contentWindow; showUps($("main", d), path); await sleep(80); return $$("main img", d).map((i) => { const cs = w.getComputedStyle(i); return { src: i.getAttribute("data-adm-src") || i.getAttribute("src"), alt: i.getAttribute("alt") || "", w: i.offsetWidth, h: i.offsetHeight, fit: cs.objectFit, attr: [+i.getAttribute("width") || 3, +i.getAttribute("height") || 2], logo: /brand|partners|logo/.test(i.src) || cs.objectFit === "contain", where: spotName(i), locked: !!i.closest("#yards, .order-dd-menu") }; }); } finally { f.remove(); }
}
function spotName(i) { if (i.closest(".hero, .page-band, .ahero, .vhero, .svhero, .phero, .contact-lead, .doors")) return "Top of page"; const s = i.closest("main > *"); return s ? secName(s) : "Photo"; }
function spotOf(m) {
  if (m.logo) return { w: Math.max(400, Math.min(900, m.w * 2 || 600)), h: 0, ratio: 0, logo: true, name: m.where };
  const hero = m.w >= 1300; let r = m.w && m.h && m.fit === "cover" ? m.w / m.h : !m.w ? m.attr[0] / m.attr[1] : m.fit === "cover" ? 1.5 : 0; if (hero && r) r = 16 / 9;
  const w = hero ? 2400 : Math.min(1600, Math.max(600, Math.ceil(((m.w || 800) * 2) / 100) * 100)); return { w, h: r ? Math.round(w / r) : 0, ratio: r, hero, name: m.where };
}
function secName(s) { const t = (s.getAttribute("aria-label") || $(".eyebrow, .band-label", s)?.textContent || $("h1, h2, h3", s)?.textContent || "").trim().replace(/\s+/g, " "), k = $("h1, h2", s)?.textContent.trim().replace(/\s+/g, " "); const n = s.matches("header") ? "Top of page" : t || k || ({ logos: "Partner logos", gallery: "Photo row" }[s.classList[0]] || "Section"); return n.length > 44 ? n.slice(0, 42) + "…" : n; }

const LOCK = [["#yards", "Yard details come from Locations and hours.", "places"], [".hero-guide", "These questions are edited in Question guide.", "guide"], [".order-dd", "Order Now links come from Locations and hours.", "places"], [".sliders, .calc-result, .calc-secondary, .calc-out, .calc-card .field", "The calculator works this out by itself.", null], ["form .field, form .form-status, form .form-note, form .field-grid", "Form fields are fixed so messages always arrive.", null]];
const lock = (e) => LOCK.find(([s]) => e.closest(s) && !(s.startsWith("form") && e.closest("button")));
V.edit = async (path) => {
  if (!pages().includes(path)) { location.hash = "#pages"; return; }
  crumbs({ t: "Pages", href: "#pages" }, nice(path)); body.replaceChildren(h("p", { class: "boot" }, "Opening the page…")); body.classList.add("flush");
  const src = await read(path); if (cur !== `edit/${path}`) return;
  const frame = h("iframe", { class: "page", sandbox: "allow-same-origin allow-scripts", title: `Editing ${nice(path)}` }), pane = h("div", { class: "pane" }, frame), panel = h("aside", { class: "panel", "aria-label": "Edit" });
  const E = (ED = { path, src, frame, pane, panel, undo: [], redo: [], sel: null, width: innerWidth < 700 ? 390 : 1440 });
  const w = (n, t) => h("button", { type: "button", "aria-pressed": String(n === E.width), onclick: (e) => { $$("button", e.target.parentNode).forEach((b) => b.setAttribute("aria-pressed", String(b === e.target))); E.width = n; fit(); } }, t);
  E.ub = h("button", { type: "button", class: "btn sm", disabled: true, onclick: () => step("undo", "redo") }, "Undo"); E.rb = h("button", { type: "button", class: "btn sm", disabled: true, onclick: () => step("redo", "undo") }, "Redo");
  body.replaceChildren(h("div", { class: "tools" }, h("div", { class: "seg" }, w(1440, "Computer"), w(820, "Tablet"), w(390, "Phone")), E.ub, E.rb, h("span", { class: "grow" }, h("span", { class: "tipline" }, "Click any words or photo to change them.")), h("button", { type: "button", class: "btn sm", onclick: () => seo() }, "Google listing"), h("button", { type: "button", class: "btn sm", onclick: () => preview(E.path, compose(E.src, E.now)) }, "Preview")), h("div", { class: "ed" }, pane, panel));
  const doc = (E.doc = await loadFrame(frame, frameHtml(src, path))); if (ED !== E) return;
  E.main = $("main", doc); E.now = serial(E.main); showUps(E.main, path); E.first = E.now; E.raw = inner(src);
  new ResizeObserver(fit).observe(pane); fit(); wire(E); overview();
};
function fit() { const E = ED; if (!E?.pane.isConnected) return; const k = Math.min(1, (E.pane.clientWidth - (E.width < 1000 ? 32 : 0)) / E.width); Object.assign(E.frame.style, { width: E.width + "px", height: E.pane.clientHeight / k + "px", transform: `scale(${k})`, marginLeft: Math.max(0, (E.pane.clientWidth - E.width * k) / 2) + "px" }); }
function commit() { const E = ED, n = serial(E.main); if (n === E.now) return; E.undo.push(E.now); if (E.undo.length > 80) E.undo.shift(); E.redo = []; E.now = n; E.ub.disabled = false; E.rb.disabled = true; persist(); }
const persist = () => putDraft(ED.path, compose(ED.src, ED.now === ED.first ? ED.raw : ED.now)); // undoing everything leaves no draft behind
function step(a, b) { typing.now(); const E = ED; if (!E[a].length) return; E[b].push(E.now); E.now = E[a].pop(); E.main.innerHTML = E.now; showUps(E.main, E.path); E.sel = null; E.ub.disabled = !E.undo.length; E.rb.disabled = !E.redo.length; persist(); overview(); }
const typing = debounce(() => ED && commit(), 500);
const INL = new Set(["A", "STRONG", "EM", "B", "I", "BR", "SPAN", "SUP", "SUB", "SMALL", "U", "MARK", "FONT", "ABBR", "TIME"]);
function leaf(e) { // a piece of text people think of as one thing: a heading, a paragraph, a button
  if (!e.textContent.trim() || e.matches("svg, svg *, select, option, input, textarea, main, section, header, ul, ol, dl")) return false; const w = ED.frame.contentWindow;
  const ok = (n) => [...n.children].every((c) => c.matches("svg, img[aria-hidden]") || (INL.has(c.tagName) && (c.tagName === "BR" || !c.textContent.trim() || w.getComputedStyle(c).display.startsWith("inline")) && ok(c))); return ok(e);
}
function hit(x, y) { // looks through shading and invisible link layers to find the words or photo underneath
  for (const e of ED.doc.elementsFromPoint(x, y)) { if (!ED.main.contains(e) || e === ED.main) continue; if (e.tagName === "IMG") return e; if (e.tagName === "VIDEO") continue; let b = null; for (let n = e; n && n !== ED.main; n = n.parentElement) { if (leaf(n)) b = n; else if (b) break; else if (n === e && ![...n.childNodes].some((c) => c.nodeType === 3 && c.data.trim())) break; } if (b) { const r = b.getBoundingClientRect(); if (y >= r.top - 2 && y <= r.bottom + 2) return b; } }
  return null;
}
function wire(E) {
  let last; const d = E.doc;
  E.main.addEventListener("click", () => {}); // iPhones only send taps when something on the page itself listens
  if (matchMedia("(hover: hover)").matches) d.addEventListener("mousemove", (e) => { const t = hit(e.clientX, e.clientY); if (t === last) return; last?.removeAttribute("data-adm-hover"); last = t; if (t && t !== E.sel) t.setAttribute("data-adm-hover", ""); });
  d.addEventListener("mouseleave", () => last?.removeAttribute("data-adm-hover"));
  d.addEventListener("click", (e) => { if (E.sel?.isContentEditable && E.sel.contains(e.target)) { if (e.target.closest("a, summary, button")) e.preventDefault(); return; } e.preventDefault(); e.stopPropagation(); const t = hit(e.clientX, e.clientY); select(t, e); }, true);
  d.addEventListener("submit", (e) => e.preventDefault(), true);
  d.addEventListener("input", () => { if (E.sel) counter(E.sel); typing(); });
  d.addEventListener("paste", (e) => { e.preventDefault(); d.execCommand("insertText", false, (e.clipboardData.getData("text/plain") || "").replace(/\s*\n\s*/g, " ")); });
  d.addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer?.files[0], t = hit(e.clientX, e.clientY); if (f && t?.tagName === "IMG") { select(t); changePhoto(t, f); } }); d.addEventListener("dragover", (e) => e.preventDefault());
  d.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); return e.shiftKey ? step("redo", "undo") : step("undo", "redo"); }
    if (!E.sel?.isContentEditable) return; if (e.key === "Escape") { e.preventDefault(); return select(null); }
    if (e.key === "Enter") { e.preventDefault(); if (E.sel.matches("p, h1, h2, address, dd, li")) d.execCommand("insertLineBreak"); else select(null); }
    if (e.key === " " && E.sel.closest("button, summary")) { e.preventDefault(); d.execCommand("insertText", false, " "); }
  });
}
document.addEventListener("keydown", (e) => { if (ED?.pane.isConnected && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.target.closest("input, textarea, dialog")) { e.preventDefault(); e.shiftKey ? step("redo", "undo") : step("undo", "redo"); } });
function counter(e) { if (!e.matches("[data-count]")) return; const m = /^\D*([\d,]*\.?\d+)(.*)$/.exec(e.textContent.trim()); if (!m) return; const n = m[1].replace(/,/g, ""); e.setAttribute("data-count", n); e.removeAttribute("data-years-since"); const set = (k, v) => (v ? e.setAttribute(k, v === true ? "" : v) : e.removeAttribute(k)); set("data-suffix", m[2].trim()); set("data-dec", (n.split(".")[1] || "").length || null); set("data-comma", m[1].includes(",")); }
function select(t) {
  const E = ED; typing.now(); if (E.sel) { E.sel.removeAttribute("data-adm-sel"); if (E.sel.isContentEditable) { E.sel.removeAttribute("contenteditable"); E.sel.removeAttribute("spellcheck"); if (!E.sel.textContent.trim()) toast("That text is empty now, so it won't show on the page.", "", ["Undo", () => step("undo", "redo")]); } commit(); }
  $$("[data-adm-item]", E.doc).forEach((x) => x.removeAttribute("data-adm-item")); E.sel = t; if (!t) return overview(); t.removeAttribute("data-adm-hover"); t.setAttribute("data-adm-sel", "");
  const L = lock(t); if (L) return E.panel.replaceChildren(back(), h("h2", {}, "This part is set elsewhere"), h("p", {}, L[1]), L[2] && h("a", { class: "btn primary", href: `#${L[2]}` }, "Open it"));
  E.panel.scrollTop = 0; t.tagName === "IMG" ? photoPanel(t) : textPanel(t);
}
const back = () => h("div", { class: "backrow" }, h("button", { type: "button", class: "backb", onclick: () => select(null) }, "‹ Whole page"), h("button", { type: "button", class: "btn sm done", onclick: () => select(null) }, "Done"));
const KIND = (e) => (e.closest("a.btn, button.btn") ? "Button" : e.matches("h1") ? "Main heading" : e.matches("h2, h3, h4") ? "Heading" : e.matches("[data-count]") ? "Number" : e.closest("a") ? "Link" : e.closest("summary") ? "Question" : "Words");
function textPanel(t) {
  const E = ED, k = KIND(t), a = t.closest("a"), cmd = (c) => () => { E.frame.contentWindow.focus(); E.doc.execCommand(c); typing(); };
  t.setAttribute("contenteditable", "true"); t.setAttribute("spellcheck", "true"); t.focus();
  E.panel.replaceChildren(back(), h("h2", {}, k), h("p", { class: "hint" }, matchMedia("(hover: hover)").matches ? "Type right on the page. Press Esc when you're done." : "Type right on the page. Tap Done when you're finished."),
    t.matches("p, li, dd") && h("div", { class: "row" }, h("button", { type: "button", class: "btn sm", onmousedown: (e) => e.preventDefault(), onclick: cmd("bold") }, h("b", {}, "Bold")), h("button", { type: "button", class: "btn sm", onmousedown: (e) => e.preventDefault(), onclick: cmd("italic") }, h("i", {}, "Italic")), h("button", { type: "button", class: "btn sm", onmousedown: (e) => e.preventDefault(), onclick: () => addLink(t) }, "Add link")),
    a && linkBox(a), !a && $$("a", t).map((x) => linkBox(x, `Link: ${x.textContent.trim().slice(0, 30)}`)), itemBox(t), docBox(t));
}
/* links */
function linkBox(a, label = "Where it goes") {
  const E = ED, now = abs(E.path, a.getAttribute("href") || ""), type = /^tel:/.test(now) ? "tel" : /^mailto:/.test(now) ? "mail" : /^https?:/.test(now) ? "web" : /\.pdf$/.test(now) ? "pdf" : now.startsWith("#") ? "spot" : "page", box = h("div");
  const set = (href, blank) => { a.setAttribute("href", href); if (blank) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); } else { a.removeAttribute("target"); a.removeAttribute("rel"); } commit(); };
  const draw = (ty) => box.replaceChildren(...({
    page: () => { const [p, frag] = now.split("#"); return [field("Page", h("select", { onchange: (e) => e.target.value && set(rel(E.path, e.target.value)) }, h("option", { value: "" }, "Choose a page"), groups().map(([g, ps]) => h("optgroup", { label: g }, ps.map((x) => h("option", { value: x, selected: ty === type && x === (p.endsWith(".html") ? p : p + ".html") }, nice(x)))))), frag && ty === type ? `Goes to a certain spot on that page (#${frag}).` : null)]; },
    spot: () => [field("Section on this page", h("select", { onchange: (e) => { const s = E.main.children[e.target.value]; if (!s) return; if (!s.id) s.id = slug(secName(s)) || `section-${e.target.value}`; set("#" + s.id); } }, h("option", { value: "" }, "Choose a section"), [...E.main.children].map((s, i) => h("option", { value: i, selected: now === "#" + s.id }, secName(s)))))],
    web: () => [field("Web address", inp(ty === type ? now : "", { type: "url", placeholder: "https://", onchange: (e) => { let v = e.target.value.trim(); if (!v) return; if (!/^https?:\/\//i.test(v)) v = "https://" + v; try { new URL(v); set(v, true); e.target.value = v; } catch { toast("That web address doesn't look right.", "bad"); } } }), "Opens in a new tab.")],
    tel: () => [field("Phone number", inp(ty === type ? now.slice(4) : "", { type: "tel", onchange: (e) => { const n = e.target.value.replace(/\D/g, ""); n.length >= 10 ? set("tel:" + n) : toast("Enter the full 10-digit number.", "bad"); } }), "Tapping it on a phone starts a call.")],
    mail: () => [field("Email address", inp(ty === type ? now.slice(7) : "", { type: "email", onchange: (e) => (/.+@.+\..+/.test(e.target.value) ? set("mailto:" + e.target.value.trim()) : toast("That email doesn't look right.", "bad")) }))],
    pdf: () => [h("p", { class: "hint" }, ty === type ? now.split("/").pop() : "Upload a spec sheet, brochure or form."), h("button", { type: "button", class: "btn sm", onclick: async () => { const p = await pickPdf(); if (p) { set(rel(E.path, p), true); toast("PDF added."); } } }, "Upload a PDF")],
  })[ty]());
  const sel = h("select", { "aria-label": label, onchange: (e) => draw(e.target.value) }, [["page", "A page on this site"], ["spot", "A section on this page"], ["web", "Another website"], ["tel", "A phone call"], ["mail", "An email"], ["pdf", "A PDF"]].map(([v, t]) => h("option", { value: v, selected: v === type }, t))); draw(type);
  return h("fieldset", {}, h("legend", {}, label), sel, box);
}
function addLink(t) {
  const E = ED, s = E.doc.getSelection(); if (!s.rangeCount || s.isCollapsed || !t.contains(s.anchorNode)) return toast("First highlight the words you want to turn into a link.");
  E.doc.execCommand("createLink", false, "contact.html"); const a = $$("a", t).find((x) => x.getAttribute("href") === "contact.html"); if (a) a.setAttribute("href", rel(E.path, "contact.html")); commit(); textPanel(t); toast("Link added. Choose where it goes on the right.");
}
function pickPdf() {
  return new Promise((ok) => { const f = h("input", { type: "file", accept: "application/pdf", onchange: async () => { const x = f.files[0]; if (!x) return ok(null); if (x.size > 3.2e6) { toast("That PDF is over 3 MB. Save a smaller copy and try again.", "bad"); return ok(null); } const sig = new TextDecoder().decode(await x.slice(0, 5).arrayBuffer()); if (sig !== "%PDF-") { toast("That file isn't a PDF.", "bad"); return ok(null); } const p = `docs/uploads/${slug(x.name.replace(/\.pdf$/i, "")) || "document"}-${Date.now().toString(36)}.pdf`; await putUp(p, x); ok(p); } }); f.hidden = true; document.body.append(f); f.addEventListener("cancel", () => { f.remove(); ok(null); }); f.addEventListener("change", () => f.remove()); f.click(); });
}
// "PDF from Walrath" rows on the Soil page
function docBox(t) { const r = t.closest(".doc-rows li"); if (!r || $("a", r)) return null; return h("fieldset", {}, h("legend", {}, "Document"), h("button", { type: "button", class: "btn sm", onclick: async () => { const p = await pickPdf(); if (!p) return; const em = $("em", r); em.replaceChildren(Object.assign(ED.doc.createElement("a"), { textContent: "Download PDF" })); const a = $("a", em); a.setAttribute("href", rel(ED.path, p)); a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); commit(); select(a); } }, "Upload the PDF")); }
/* repeating things: FAQ rows, cards, photos in a row, stats */
function itemOf(t) { for (let e = t; e && e.parentElement && e.parentElement !== ED.main; e = e.parentElement) { if (e.matches("[role=tab], [role=tabpanel], .fx-panel, .wrap, .sec-head > *") || INL.has(e.tagName) && !e.matches("a.tile, a.mtile, a.door, a.post-card, .logo-row *")) continue; const same = [...e.parentElement.children].filter((x) => x.tagName === e.tagName && (x.classList[0] || "") === (e.classList[0] || "")); if (e.matches("details, figure, li, article, .stat, .tile, .mtile, .rental-tile, .post-card") && !e.closest(".mz-list") || same.length > 1 && e.classList.length && e.matches("div, a, li")) return { e, same }; } return null; }
function itemBox(t) {
  const it = itemOf(t); if (!it) return null; const { e, same } = it, i = same.indexOf(e), sib = (d) => same[i + d]; e.setAttribute("data-adm-item", ""); const re = () => { commit(); select(t.isConnected ? t : null); };
  const b = (l, f, dis) => h("button", { type: "button", class: "btn sm", disabled: dis, onclick: f }, l);
  return h("fieldset", {}, h("legend", {}, `This item (${i + 1} of ${same.length})`), h("div", { class: "row" }, b("Move earlier", () => { sib(-1).before(e); re(); }, !i), b("Move later", () => { sib(1).after(e); re(); }, i === same.length - 1),
    b("Copy it", () => { select(null); const c = e.cloneNode(true); $$("[id]", c).forEach((x) => x.removeAttribute("id")); c.removeAttribute("id"); $$("*", c).concat(c).forEach((x) => STRIP.forEach((a) => x.removeAttribute(a))); e.after(c); commit(); c.scrollIntoView({ block: "center" }); toast("Copied. Click the copy to change it."); }),
    b(e.hidden ? "Show" : "Hide", () => { e.hidden = !e.hidden; re(); }), b("Remove", () => { select(null); e.remove(); commit(); toast("Removed.", "", ["Undo", () => step("undo", "redo")]); }, same.length < 2)));
}
/* photos */
async function changePhoto(img, file) {
  const E = ED, i = $$("img", E.main).indexOf(img), html = compose(E.src, serial(E.main)); const [m, p] = await Promise.all([measure(html, E.path, 1440), measure(html, E.path, 390)]); const spot = spotOf(m[i]);
  const cur = file === "current" ? img.currentSrc || img.src : file; const src = file === "current" ? new URL(img.getAttribute("src"), E.doc.baseURI).href : cur;
  const r = await WPhoto.edit({ source: src, spot, alt: img.getAttribute("alt") || "", phone: spot.logo || !p[i].w ? null : { ratio: p[i].w / p[i].h }, library, title: spot.logo ? "Change this logo" : "Change this photo" }); if (!r) return;
  await putUp(r.path, r.main); await putUp(r.smallPath, r.small); useShot(img, r, E.path); showUps(E.main, E.path); commit(); if (E.sel === img) photoPanel(img); toast("Photo updated.", "", ["Undo", () => step("undo", "redo")]);
}
function useShot(img, r, path) {
  for (const a of ["data-adm-src", "data-adm-set", "data-placeholder"]) img.removeAttribute(a); img.setAttribute("src", rel(path, r.path)); img.setAttribute("srcset", `${rel(path, r.smallPath)} ${r.sw}w, ${rel(path, r.path)} ${r.w}w`); if (!img.getAttribute("sizes")) img.setAttribute("sizes", "(max-width: 900px) 100vw, 50vw");
  img.setAttribute("width", r.w); img.setAttribute("height", r.h); img.setAttribute("alt", r.alt); if (img.hasAttribute("data-src")) img.setAttribute("data-src", rel(path, r.path)); if (r.pos) img.style.objectPosition = `${r.pos[0]}% ${r.pos[1]}%`; else img.style.removeProperty("object-position"); if (!img.getAttribute("style")) img.removeAttribute("style");
}
async function photoPanel(img) {
  const E = ED, g = h("div", { class: "grade" }, "Checking this photo…"), alt = inp(img.getAttribute("alt") || "", { rows: 2, maxlength: 160, onchange: (e) => { img.setAttribute("alt", e.target.value.trim()); commit(); } }), a = img.closest("a");
  E.panel.replaceChildren(back(), h("h2", {}, "Photo"), h("img", { class: "thumb", src: img.currentSrc || img.src, alt: "" }), g, h("button", { type: "button", class: "btn primary", onclick: () => changePhoto(img) }, "Replace photo"), h("button", { type: "button", class: "btn", onclick: () => changePhoto(img, "current") }, "Adjust this photo"), field("Describe the photo", alt, "For blind visitors and Google."), a && linkBox(a), itemBox(img));
  const m = await measure(compose(E.src, E.now), E.path, 1440), x = m[$$("img", E.main).indexOf(img)]; if (!x || E.sel !== img) return; const s = spotOf(x), n = await natural(img.src); if (E.sel !== img) return; if (!n[0]) return g.replaceChildren(h("b", {}, "This photo didn't load"), h("span", {}, `Best size: ${s.w} × ${s.h || "any"}.`)); const q = s.logo ? null : WPhoto.grade(s.ratio ? Math.min(n[0], n[1] * s.ratio) : n[0], s.w);
  if (q) { g.className = `grade ${q.level}`; g.replaceChildren(h("b", {}, q.label), h("span", {}, `Best size: ${s.w} × ${s.h || "any"}. This one: ${n[0]} × ${n[1]}.`)); } else g.replaceChildren(h("b", {}, "Logo"), h("span", {}, `Best: at least ${s.w} pixels wide, with a clear background (PNG).`));
}
const natural = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok([0, 0]); i.src = u; });
/* whole-page panel */
function overview() {
  const E = ED; if (!E) return; const secs = [...E.main.children].filter((s) => !s.matches("script, style")), imgs = $$("img", E.main).filter((i) => i.getAttribute("src") && !lock(i));
  const row = (s, i) => { const top = s.matches("header"), b = (l, t, f, d) => h("button", { type: "button", class: "ic", title: t, "aria-label": `${t}: ${secName(s)}`, disabled: d, onclick: f }, l), re = () => { commit(); overview(); };
    return h("li", { class: s.hidden ? "off" : "" }, h("button", { type: "button", class: "nm", onclick: () => s.scrollIntoView({ block: "start" }) }, secName(s)), top ? null : [b("↑", "Move up", () => { secs[i - 1].before(s); re(); s.scrollIntoView({ block: "center" }); }, secs[i - 1]?.matches("header") || !i), b("↓", "Move down", () => { secs[i + 1].after(s); re(); s.scrollIntoView({ block: "center" }); }, i === secs.length - 1), b(s.hidden ? "Show" : "Hide", s.hidden ? "Show" : "Hide", () => { s.hidden = !s.hidden; re(); }), s.hasAttribute("data-added") && b("×", "Delete", () => { s.remove(); re(); toast("Section deleted.", "", ["Undo", () => step("undo", "redo")]); })]); };
  E.panel.replaceChildren(h("h2", {}, nice(E.path)), h("p", { class: "hint" }, "Tap any words or photo on the page. Or use these:"), h("h3", {}, "Sections"), h("ol", { class: "secs" }, secs.map(row)), h("button", { type: "button", class: "btn", onclick: addSection }, "Add a section"),
    h("h3", {}, `Photos (${imgs.length})`), h("div", { class: "phs" }, imgs.map((i) => h("button", { type: "button", "aria-label": `Edit photo: ${i.alt || "no description"}`, onclick: () => { i.scrollIntoView({ block: "center" }); select(i); } }, h("img", { src: i.currentSrc || new URL(i.getAttribute("src"), E.doc.baseURI).href, alt: "", loading: "lazy" })))),
    S.drafts.has(E.path) && h("button", { type: "button", class: "btn danger", onclick: async () => { if (await confirmBox("Throw away your changes?", `${nice(E.path)} goes back to what's live now.`, "Throw away", "danger")) { await dropDraft(E.path); route(); } } }, "Throw away changes to this page"),
    /name="generator" content="walrath-admin"/.test(E.src) && h("button", { type: "button", class: "btn danger", onclick: delPage }, "Delete this page"));
}
async function delPage() { const p = ED.path; if (!(await confirmBox("Delete this page?", "It comes off the site when you publish. Links to it will be removed from the project, sand and blog lists.", "Delete", "danger"))) return; const d = S.drafts.get(p); if (d?.template) await dropDraft(p); else await putDraft(p, "", { remove: true }); for (const q of ["blog.html", "soil.html", "sand.html"]) if (pages().includes(q)) { const s = await read(q), o = onMain(s, (m) => { const l = $$("a", m).filter((a) => abs(q, a.getAttribute("href") || "") === p); if (!l.length) return false; l.forEach((a) => (a.closest(".panel, .plist-row, .case") || a).remove()); }); if (o !== s) await putDraft(q, o); } await mapSite(p, false); toast("Page deleted. Publish to finish."); location.hash = "#pages"; }
const SEC = {
  "Words": (p) => `<section class="svbody"><div class="wrap"><div data-a="up"><h2>New heading</h2><p class="svbody-lede">Write a few sentences here.</p></div></div></section>`,
  "Photo and words": (p) => `<section class="origin"><div class="wrap origin-grid"><div class="origin-media" data-a="clip"><img src="${rel(p, "img/site/shop.webp")}" alt="" width="1600" height="1067" loading="lazy" decoding="async"></div><div class="origin-copy" data-a="up"><div class="eyebrow">Small label</div><h2>New heading</h2><p>Write a few sentences here.</p><a class="text-link" href="${rel(p, "contact.html")}">Contact us &rarr;</a></div></div></section>`,
  "Row of photos": (p) => `<section class="gallery"><div class="wrap"><div class="gallery-grid">${["shop", "svc-blending", "delivery-load"].map((x) => `<figure data-a="clip"><img src="${rel(p, `img/site/${x}.webp`)}" alt="" width="1600" height="1200" loading="lazy" decoding="async"><figcaption>Caption</figcaption></figure>`).join("")}</div></div></section>`,
  "Questions and answers": (p) => `<section class="faq"><div class="wrap faq-grid"><div data-a="up"><div class="eyebrow">FAQ</div><h2>Common questions</h2></div><div class="faq-list" data-a="up">${[1, 2, 3].map((n) => `<details class="faq-item"><summary>Question ${n}?<span aria-hidden="true"></span></summary><p>Answer goes here.</p></details>`).join("")}</div></div></section>`,
  "Dark band with a button": (p) => `<section class="cta-band"><div class="wrap cta-inner" data-a="up"><div><h2>New heading</h2><p>One short sentence.</p></div><div class="cta-btns"><a class="btn btn-primary" href="${rel(p, "contact.html")}">Contact us</a></div></div></section>`,
};
async function addSection() {
  const k = await new Promise((ok) => { const d = dialog("Add a section", h("div", { class: "jobs" }, Object.keys(SEC).map((n) => h("button", { type: "button", class: "job", onclick: () => { pick = n; $("dialog.dlg").done(n); } }, h("b", {}, n), h("span", {}, { "Words": "A heading and a paragraph.", "Photo and words": "A photo on one side, words on the other.", "Row of photos": "Three photos with captions.", "Questions and answers": "Rows people can open.", "Dark band with a button": "A strong finish that gets people to call or click." }[n]))))); let pick; d.then(ok); });
  if (!k) return; const t = ED.doc.createElement("template"); t.innerHTML = SEC[k](ED.path); const s = t.content.firstElementChild; s.setAttribute("data-added", ""); const c = $("#contact", ED.main); c && c.parentElement === ED.main ? c.before(s) : ED.main.append(s); commit(); overview(); s.scrollIntoView({ block: "center" }); toast("Section added. Click its words or photos to fill it in, and use the arrows to move it.");
}
function seo() {
  const E = ED, now = getHead(E.src), t = inp(now.title, { oninput: up }), d = inp(now.desc, { rows: 3, oninput: up }), g = h("div", { class: "goog" }), tn = h("small"), dn = h("small");
  function up() { const T = t.value, D = d.value, p = E.path.replace(/(^|\/)index\.html$/, "$1").replace(".html", ""); g.replaceChildren(h("small", {}, `www.tewalrath.com${p ? " › " + p.replace(/\//g, " › ") : ""}`), h("b", {}, T.length > 62 ? T.slice(0, 60) + "…" : T), h("span", {}, D.length > 158 ? D.slice(0, 156) + "…" : D)); tn.textContent = T.length > 60 ? `${T.length} letters. Google may cut it off after about 60.` : `${T.length} letters. Good length.`; dn.textContent = D.length > 158 ? `${D.length} letters. Google may cut it off after about 155.` : D.length < 60 ? "A little short. Say what it is and where." : `${D.length} letters. Good length.`; } up();
  dialog("How this page looks in Google", h("div", {}, g, field("Title", t), tn, field("Description", d), dn), [["Cancel", null], ["Save", () => { E.src = setHead(E.src, { title: t.value.trim(), desc: d.value.trim() }); persist(); toast("Google listing updated."); return true; }, "primary"]], true);
}
function preview(path, html) {
  const f = h("iframe", { class: "pv", sandbox: "allow-scripts allow-same-origin", title: "Preview" }), box = h("div", { class: "pvbox" }, f), set = (w) => (e) => { $$("button", e.target.parentNode).forEach((b) => b.setAttribute("aria-pressed", String(b === e.target))); f.style.width = w; }, b = (t, w, on) => h("button", { type: "button", "aria-pressed": String(!!on), onclick: set(w) }, t);
  f.srcdoc = frameHtml(html, path, true); f.addEventListener("load", () => f.contentDocument.addEventListener("click", (e) => { const a = e.target.closest("a"); if (a && !(a.getAttribute("href") || "").startsWith("#")) { e.preventDefault(); toast("Links are switched off in the preview."); } }));
  const d = h("dialog", { class: "full", "aria-label": "Preview" }, h("header", {}, h("h2", {}, `Preview: ${nice(path)}`), h("div", { class: "seg" }, b("Computer", "100%", 1), b("Tablet", "820px"), b("Phone", "390px")), h("button", { type: "button", class: "btn", onclick: () => { d.close(); d.remove(); } }, "Close preview")), box); d.addEventListener("close", () => d.remove()); document.body.append(d); d.showModal();
}

/* ---------- photos: checkup + library ---------- */
const libFiles = () => [...S.files.keys(), ...S.ups.keys()].filter((p, i, a) => /^img\/.+\.(webp|jpe?g|png)$/.test(p) && !/-(sm|lg|mobile)\./.test(p) && !/^img\/(brand|catalog|w|scene)\//.test(p) && a.indexOf(p) === i).reverse();
function library() {
  return new Promise((ok) => { const grid = h("div", { class: "lib" }), s = inp("", { type: "search", placeholder: "Search by name, like truck or field", "aria-label": "Search photos", oninput: draw }); let picked = null;
    function draw() { grid.replaceChildren(...libFiles().filter((p) => p.includes(s.value.toLowerCase().trim().replace(/\s+/g, "-"))).slice(0, 240).map((p) => h("button", { type: "button", onclick: () => { picked = p; const d = grid.closest("dialog"); d.done(p); } }, h("img", { src: upUrl(p) || "/" + p, loading: "lazy", alt: "" }), h("span", {}, p.split("/").pop().replace(/(-[0-9a-f]{8})?\.\w+$/, "").replace(/-/g, " "))))); }
    draw(); dialog("Photos already on the site", h("div", {}, s, grid), null, true).then((p) => ok(p ? upUrl(p) || "/" + p : null)); });
}
let CHECK = null;
V.photos = async () => {
  crumbs("Photos"); const out = h("div"), go = h("button", { type: "button", class: "btn primary", onclick: run }, CHECK ? "Check again" : "Check every photo");
  body.replaceChildren(head("Photos", "Checks each photo against the exact spot it sits in, on the main pages, services and projects.", go), out); if (CHECK) show();
  async function run() {
    go.disabled = true; const ps = groups().filter(([g]) => g !== "Material pages").flatMap(([, v]) => v), bar = h("progress", { max: ps.length, value: 0 }), lab = h("p"); out.replaceChildren(h("div", { class: "card" }, lab, bar)); CHECK = []; const seen = new Map();
    for (const p of ps) { if (!out.isConnected) return; lab.textContent = `Checking ${nice(p)}…`; const html = await read(p), m = await measure(html, p, 1440);
      for (let i = 0; i < m.length; i++) { const x = m[i]; if (x.logo || x.locked || !x.src || /^(https?|data):/.test(x.src)) continue; const a = abs(p, x.src), u = upUrl(a) || "/" + a; if (!seen.has(a)) { const n = await natural(u); let c; try { c = WPhoto.crispness(await WPhoto.open(u)); } catch {} seen.set(a, { n, c }); } const { n, c } = seen.get(a), s = spotOf(x); if (!n[0]) continue; CHECK.push({ p, i, a, u, n, s, alt: x.alt, g: WPhoto.grade(s.ratio ? Math.min(n[0], n[1] * s.ratio) : n[0], s.w, c) }); } bar.value++; }
    go.disabled = false; go.textContent = "Check again"; show();
  }
  function show() {
    const L = ["bad", "warn", "ok", "great"], n = (l) => CHECK.filter((x) => x.g.level === l).length, noalt = CHECK.filter((x) => !x.alt).length, bad = CHECK.filter((x) => x.g.level === "bad" || x.g.level === "warn").sort((a, b) => L.indexOf(a.g.level) - L.indexOf(b.g.level) || a.n[0] / a.s.w - b.n[0] / b.s.w), good = CHECK.filter((x) => !bad.includes(x));
    const row = (x) => h("li", {}, h("img", { src: x.u, alt: "", loading: "lazy" }), h("div", {}, h("b", {}, nice(x.p)), h("span", {}, x.s.name), h("small", {}, `Best ${x.s.w} × ${x.s.h || "any"}. This one is ${x.n[0]} × ${x.n[1]}.`)), h("span", { class: `pill ${x.g.level}` }, x.g.label), h("div", { class: "row" }, h("button", { type: "button", class: "btn sm primary", onclick: () => fix(x, "current") }, "Fix this photo"), h("button", { type: "button", class: "btn sm", onclick: () => fix(x) }, "Use a different one")));
    out.replaceChildren(h("div", { class: "sum" }, [["great", "Great"], ["ok", "Good"], ["warn", "Could be better"], ["bad", "Too small"]].map(([l, t]) => h("div", { class: l }, h("b", {}, String(n(l))), h("span", {}, t)))), noalt ? h("p", { class: "hint" }, `${noalt} photo spots have no description. Some are only decoration, which is fine.`) : null, bad.length ? h("ul", { class: "checks" }, bad.map(row)) : h("p", { class: "card" }, "Every photo is a good fit for its spot."), h("details", { class: "pg" }, h("summary", {}, `Photos that already fit well (${good.length})`), h("ul", { class: "checks" }, good.map(row))));
  }
  async function fix(x, how) { CHECK = CHECK.filter((y) => y !== x); location.hash = `#edit/${x.p}`; for (let i = 0; i < 80 && !(ED?.path === x.p && ED.panel?.isConnected && ED.main); i++) await sleep(100); const img = $$("img", ED.main)[x.i]; if (!img) return; img.scrollIntoView({ block: "center" }); select(img); changePhoto(img, how); }
};

/* ---------- simple forms ---------- */
V.news = async () => {
  crumbs("Announcement"); const d = await site(), a = d.announcement, on = h("input", { type: "checkbox", id: "a-on", checked: a.on }), t = inp(a.text, { rows: 2, maxlength: 180, placeholder: "Example: All yards are closed Thursday, January 1. Happy New Year!" }), lt = inp(a.linkText, { placeholder: "See hours" }), l = inp(a.link, { placeholder: "supply#yards or https://…" }), s = inp(a.start, { type: "date" }), e = inp(a.end, { type: "date" }), tone = h("select", {}, h("option", { value: "dark", selected: a.tone !== "red" }, "Dark"), h("option", { value: "red", selected: a.tone === "red" }, "Red, for urgent news")), pv = h("div");
  const draw = () => pv.replaceChildren(on.checked && t.value ? h("div", { class: `note ${tone.value}` }, t.value, lt.value && l.value ? [" ", h("u", {}, lt.value)] : null) : h("p", { class: "hint" }, "The announcement is off."));
  body.replaceChildren(head("Announcement", "A bar across the top of every page."), h("form", { class: "card form", oninput: draw, onsubmit: async (ev) => { ev.preventDefault(); if (on.checked && !t.value.trim()) return toast("Write the announcement first.", "bad"); if (s.value && e.value && e.value < s.value) return toast("The last day is before the first day.", "bad"); d.announcement = { on: on.checked, text: t.value.trim(), linkText: lt.value.trim(), link: l.value.trim(), start: s.value, end: e.value, tone: tone.value }; await saveSite(d); toast("Saved to your draft. Publish when you're ready."); } }, h("label", { class: "check", for: "a-on" }, on, "Show an announcement"), field("Message", t), h("div", { class: "two" }, field("First day", s, "Leave blank to start now."), field("Last day", e, "It comes down by itself after this day.")), h("div", { class: "two" }, field("Link words (optional)", lt), field("Link goes to", l)), field("Color", tone), h("h3", {}, "Preview"), pv, h("button", { class: "btn primary" }, "Save"))); draw();
};
const digits = (s) => s.replace(/\D/g, "").slice(-10), usPhone = (s) => { const n = digits(s); return n.length === 10 ? `(${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}` : null; };
async function swapEverywhere(pairs) { pairs = pairs.filter(([a, b]) => a && b && a !== b); if (!pairs.length) return 0; return every((s) => { for (const [a, b, raw] of pairs) s = raw ? s.split(a).join(b) : swap(s, a, b); return s; }, "Updating every page…"); }
const phonePairs = (o, n) => [[o, n], [`tel:${digits(o)}`, `tel:${digits(n)}`, 1], [`+1-${digits(o).replace(/(...)(...)(....)/, "$1-$2-$3")}`, `+1-${digits(n).replace(/(...)(...)(....)/, "$1-$2-$3")}`, 1]];
V.places = async () => {
  crumbs("Locations and hours"); const d = await site();
  const card = (o, name, i) => { const f = { phone: inp(o.phone, { type: "tel" }), email: inp(o.email, { type: "email" }), addr: inp(o.addr || o.address) }; if (i != null) Object.assign(f, { hours: inp(o.hours, { rows: 2 }), maps: inp(o.maps, { type: "url" }), order: inp(o.order, { type: "url" }), note: inp(o.note, { rows: 5 }), stock: inp(o.stock.join(", "), { rows: 2 }) });
    const shot = i != null && h("div", { class: "shot" }, h("img", { src: upUrl(o.img) || "/" + o.img, alt: "" }), h("button", { type: "button", class: "btn sm", onclick: async () => { const r = await WPhoto.edit({ spot: { w: 1200, h: 900, ratio: 4 / 3, name: `${name} yard` }, alt: `${name} location`, library, title: `${name} photo` }); if (!r) return; await putUp(r.path, r.main); const x = await site(); x.yards[i].img = r.path; await saveSite(x); d.yards[i].img = r.path; shot.firstChild.src = upUrl(r.path); toast("Photo saved to your draft."); } }, "Change photo"));
    return h("form", { class: "card form", onsubmit: async (ev) => { ev.preventDefault(); const b = $("button.primary", ev.target), ph = usPhone(f.phone.value); if (!ph) return toast("Enter the full 10-digit phone number.", "bad"); if (!/.+@.+\..+/.test(f.email.value)) return toast("That email doesn't look right.", "bad"); b.disabled = true; f.phone.value = ph; const old = { phone: o.phone, email: o.email, addr: o.addr || o.address, order: o.order }, na = f.addr.value.trim(), st = (s) => s.split(",")[0].trim();
      const pairs = [...(ph !== old.phone ? phonePairs(old.phone, ph) : []), [old.email, f.email.value.trim()], [old.email, f.email.value.trim(), 1], ...(na !== old.addr ? [[st(old.addr), st(na)]] : []), ...(i != null ? [[old.order, f.order.value.trim(), 1]] : [])];
      const n = await swapEverywhere(pairs), x = await site(), y = i != null ? x.yards[i] : x.office; Object.assign(y, { phone: ph, email: f.email.value.trim() }); if (i != null) Object.assign(y, { addr: na, tel: "tel:" + digits(ph), hours: f.hours.value.trim(), maps: f.maps.value.trim(), order: f.order.value.trim(), note: f.note.value.trim(), stock: f.stock.value.split(",").map((s) => s.trim()).filter(Boolean) }); else y.address = na; await saveSite(x); Object.assign(o, y); b.disabled = false; toast(n ? `Saved. Also updated on ${n} page${n > 1 ? "s" : ""}.` : "Saved to your draft."); } },
      h("h2", {}, name), shot, h("div", { class: "two" }, field("Phone", f.phone), field("Email", f.email)), field("Address", f.addr), i != null && [field("Hours", f.hours, "Example: Mon to Fri 7 to 5, Sat 8 to 4"), field("Description", f.note), field("Products at this yard", f.stock, "Separate them with commas."), h("div", { class: "two" }, field("Order Now link", f.order), field("Map link", f.maps))], h("button", { class: "btn primary" }, `Save ${name}`)); };
  body.replaceChildren(head("Locations and hours", "Change a phone, email or address once and it updates on every page."), card(d.office, "Main office"), d.yards.map((y, i) => card(y, y.city, i)));
};
V.team = async () => {
  crumbs("Team contacts"); body.replaceChildren(head("Team contacts", "The person shown in each division's contact box. A change here updates every page in that division."), h("p", { class: "boot" }, "Loading…"));
  const D = [["trucking", "Trucking", "trucking.html"], ["soil", "Soil Technologies", "soil.html"], ["sand", "Sand Products", "sand.html"]], cards = [];
  for (const [k, name, pg] of D) { const src = await read(pg), m = new DOMParser().parseFromString(inner(src), "text/html"), box = $(`.poc-logo--${k}`, m)?.closest(".poc"); if (!box) continue; const im = $(".poc-photo img", box), n = inp($(".poc-name strong", box).textContent), t = inp($(".poc-name span", box).textContent); let shot = null; const u = abs(pg, im.getAttribute("src")), th = h("img", { src: upUrl(u) || "/" + u, alt: "" }), stand = h("p", { class: "warnline", hidden: !im.dataset.placeholder }, "This is a stand-in face, not a real employee. Add a real photo before the site goes live.");
    cards.push(h("form", { class: "card form person", onsubmit: async (e) => { e.preventDefault(); const c = await every((s, p) => (s.includes(`poc-logo--${k}`) ? onMain(s, (mm) => { for (const l of $$(`.poc-logo--${k}`, mm)) { const b = l.closest(".poc"), i = $(".poc-photo img", b); $(".poc-name strong", b).textContent = n.value.trim(); $(".poc-name span", b).textContent = t.value.trim(); if (shot) useShot(i, shot, p); i.setAttribute("alt", n.value.trim()); } }) : null), "Updating contact boxes…"); toast(c ? `Updated on ${c} page${c > 1 ? "s" : ""}.` : "Nothing changed."); } }, th, h("div", {}, h("h2", {}, name), stand, h("div", { class: "two" }, field("Name", n), field("Title", t)), h("div", { class: "row" }, h("button", { type: "button", class: "btn", onclick: async () => { const r = await WPhoto.edit({ spot: { w: 1000, h: 1250, ratio: .8, name: `${name} contact` }, alt: n.value, library, title: "Contact photo" }); if (!r) return; await putUp(r.path, r.main); await putUp(r.smallPath, r.small); shot = r; th.src = upUrl(r.path); stand.hidden = true; toast("Now press Save."); } }, "Change photo"), h("button", { class: "btn primary" }, "Save")))));
  }
  if (cur === "team") body.lastChild.replaceWith(h("div", {}, cards));
};
V.guide = async () => {
  crumbs("Question guide"); const d = await site(), T = { who: "First question", "need-home": "After Homeowner", "need-pro": "After Contractor", "need-unsure": "After I'm not sure", project: "Project", fulfill: "Pickup or delivery", yard: "Area", "yard-outside": "Outside the yard areas", nursery: "Plants", other: "Not a yard order", spec: "Technical specs" };
  const P = { lawn: "Lawn", garden: "Garden beds or pots", drive: "Driveway, path or drainage", mulch: "Cover beds or a play area", unsure: "Not sure" };
  body.replaceChildren(head("Question guide", "The “Don't know where to start” helper on the home page. Change the wording any time. Where each answer leads stays the same."), h("form", { class: "form", onsubmit: async (e) => { e.preventDefault(); const x = await site(); x.guide = d.guide; x.projects = d.projects; await saveSite(x); toast("Saved to your draft."); } }, Object.entries(d.guide).map(([k, g], i) => h("details", { class: "card", open: !i }, h("summary", {}, h("b", {}, T[k] || k), h("span", {}, g.question)), field("Question", inp(g.question, { oninput: (e) => (g.question = e.target.value) })), field("Helper line", inp(g.help, { rows: 2, oninput: (e) => (g.help = e.target.value) })), h("h3", {}, "Answers"), Object.keys(g.options).map((o) => h("div", { class: "fld" }, inp(g.options[o], { "aria-label": "Answer", oninput: (e) => (g.options[o] = e.target.value) }))))), h("details", { class: "card" }, h("summary", {}, h("b", {}, "Advice for each project")), Object.keys(d.projects).map((k) => field(P[k] || k, inp(d.projects[k], { rows: 2, oninput: (e) => (d.projects[k] = e.target.value) })))), h("div", { class: "stick" }, h("button", { class: "btn primary" }, "Save the guide"))));
};
const navOf = (s, p) => { const m = /<div class="nav-links">([\s\S]*?)<\/div>/.exec(s); return m ? [...m[1].matchAll(/<a href="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g)].map((x) => ({ to: abs(p, x[1]), t: plain(x[3]), cur: /aria-current/.test(x[2]) })) : null; };
V.menu = async () => {
  crumbs("Menu"); const was = navOf(await read("index.html"), "index.html"), L = was.map((x) => ({ ...x })), ol = h("ol", { class: "menu" });
  const draw = () => ol.replaceChildren(...L.map((x, i) => h("li", {}, inp(x.t, { "aria-label": "Menu words", maxlength: 24, oninput: (e) => (x.t = e.target.value) }), h("select", { "aria-label": "Goes to", onchange: (e) => (x.to = e.target.value) }, groups().filter(([g]) => g !== "Material pages").map(([g, ps]) => h("optgroup", { label: g }, ps.map((p) => h("option", { value: p, selected: p === x.to }, nice(p)))))), h("button", { type: "button", class: "ic", "aria-label": "Move left", disabled: !i, onclick: () => { L.splice(i - 1, 0, L.splice(i, 1)[0]); draw(); } }, "↑"), h("button", { type: "button", class: "ic", "aria-label": "Move right", disabled: i === L.length - 1, onclick: () => { L.splice(i + 1, 0, L.splice(i, 1)[0]); draw(); } }, "↓"), h("button", { type: "button", class: "ic", "aria-label": "Remove", disabled: L.length < 3, onclick: () => { L.splice(i, 1); draw(); } }, "×"))));
  draw(); body.replaceChildren(head("Menu", "The links across the top of every page. Five or six short ones fit best."), h("form", { class: "card form", onsubmit: async (e) => { e.preventDefault(); if (L.some((x) => !x.t.trim())) return toast("Every menu item needs words.", "bad"); if (L.length > 6 || L.map((x) => x.t).join("").length > 74) { if (!(await confirmBox("That's a long menu", "It may wrap onto two lines on smaller computers. Save it anyway?", "Save"))) return; } const key = JSON.stringify(was.map((x) => [x.to, x.t])), n = await every((s, p) => { const now = navOf(s, p); if (!now || JSON.stringify(now.map((x) => [x.to, x.t])) !== key) return null; const c = now.find((x) => x.cur)?.to; return s.replace(/(<div class="nav-links">)[\s\S]*?(<\/div>)/, (_, a, b) => a + L.map((x) => `<a href="${rel(p, x.to)}"${x.to === c ? ' aria-current="page"' : ""}>${esc(x.t.trim())}</a>`).join("") + b); }, "Updating the menu…"); toast(n ? `Menu updated on ${n} pages.` : "Nothing changed."); if (n) V.menu(); } }, ol, h("div", { class: "row" }, h("button", { type: "button", class: "btn", onclick: () => { L.push({ t: "New link", to: "contact.html" }); draw(); } }, "Add a link"), h("button", { class: "btn primary" }, "Save the menu"))));
};
V.find = async () => {
  crumbs("Find and replace"); const a = inp("", { required: true }), b = inp(""), c = h("input", { type: "checkbox", id: "fr" }), out = h("div");
  body.replaceChildren(head("Find and replace", "Change the same words on every page at once."), h("form", { class: "card form", onsubmit: async (e) => { e.preventDefault(); const from = a.value; if (from.trim().length < 2) return toast("Type at least two letters.", "bad"); out.replaceChildren(h("p", {}, "Looking…")); const hits = []; for (const p of pages()) { const s = await read(p), k = "\u0001"; const n = swap(s, from, k, c.checked).split(k).length - 1; if (n) hits.push([p, n]); }
    if (!hits.length) return out.replaceChildren(h("p", { class: "card" }, "Those words aren't on any page.")); const boxes = hits.map(([p, n]) => h("label", { class: "check" }, h("input", { type: "checkbox", checked: true, value: p }), nice(p), h("small", {}, `${n} time${n > 1 ? "s" : ""}`))); out.replaceChildren(h("div", { class: "card" }, h("h2", {}, `Found on ${hits.length} page${hits.length > 1 ? "s" : ""}`), h("div", { class: "hits" }, boxes), h("button", { type: "button", class: "btn primary", disabled: !b.value, onclick: async () => { const ok = new Set($$("input:checked", out).map((i) => i.value)), n = await every((s, p) => (ok.has(p) ? swap(s, from, b.value, c.checked) : null), "Replacing…"); out.replaceChildren(); toast(`Replaced on ${n} page${n === 1 ? "" : "s"}. Review before you publish.`); } }, "Replace on the checked pages"))); } }, field("Find", a), field("Change it to", b), h("label", { class: "check", for: "fr" }, c, "Ignore capital letters"), h("button", { class: "btn" }, "Find")), out);
};

/* ---------- add pages ---------- */
async function mapSite(p, add) { if (!pages().includes(p) && add) return; const s = await read("sitemap.xml").catch(() => null); if (!s) return; const l = `  <url><loc>https://www.tewalrath.com/${p.replace(".html", "")}</loc></url>\n`; await source("sitemap.xml"); await putDraft("sitemap.xml", add ? (s.includes(l) ? s : s.replace("</urlset>", l + "</urlset>")) : s.replace(l, "")); }
async function newPage(path, tpl, main, meta) { let s = (await source(tpl)).content.replace(/\n?[ \t]*<link rel="preload" as="image"[^>]*>/g, ""); s = setHead(compose(s, main), { ...meta, title: `${meta.title} | TE Walrath`, canon: `https://www.tewalrath.com/${path.replace(".html", "")}` }).replace(/ aria-current="page"/g, ""); if (!s.includes('content="walrath-admin"')) s = s.replace("</title>", '</title>\n  <meta name="generator" content="walrath-admin" />'); await putDraft(path, s, { template: tpl, baseSha: null }); await mapSite(path, true); }
const im = (p, r, sizes = "(max-width: 900px) 100vw, 55vw", x = 'loading="lazy"') => `<img src="${rel(p, r.path)}" srcset="${rel(p, r.smallPath)} ${r.sw}w, ${rel(p, r.path)} ${r.w}w" sizes="${sizes}" alt="${esc(r.alt)}" width="${r.w}" height="${r.h}" ${x} decoding="async">`;
const paras = (t) => t.trim().split(/\n\s*\n/).map((x) => `<p>${esc(x.trim()).replace(/\n/g, "<br>")}</p>`).join("\n");
function shotPicker(label, spot, n = 1) { const list = [], box = h("div", { class: "shots" }), b = h("button", { type: "button", class: "btn", onclick: async () => { const r = await WPhoto.edit({ spot, library, title: label }); if (!r) return; await putUp(r.path, r.main); await putUp(r.smallPath, r.small); if (n === 1) list.length = 0; list.push(r); draw(); } }, n > 1 ? "Add a photo" : "Choose a photo"), draw = () => { box.replaceChildren(...list.map((r, i) => h("span", {}, h("img", { src: upUrl(r.path), alt: "" }), h("button", { type: "button", class: "ic", "aria-label": "Remove photo", onclick: () => { list.splice(i, 1); draw(); } }, "×")))); b.hidden = n > 1 && list.length >= n; }; return { list, el: h("div", { class: "fld" }, h("b", {}, label), h("small", {}, `Best size ${spot.w} × ${spot.h} or larger. Any size will be fitted.`), box, b) }; }
V.add = async (kind) => {
  if (!kind) { crumbs("Add a page or post"); const j = (k, t, d) => h("a", { class: "job", href: `#add/${k}` }, h("b", {}, t), h("span", {}, d)); return body.replaceChildren(head("What are you adding?", "Fill in a short form and the page is built to match the rest of the site."), h("div", { class: "jobs" }, j("project", "Project", "Show off a finished job, with photos."), h("a", { class: "job", href: "#jobs" }, h("b", {}, "Job opening"), h("span", {}, "Adds it to the Careers page.")), h("a", { class: "job", href: "#products/new" }, h("b", {}, "Product"), h("span", {}, "Adds it to the yards that sell it.")), j("post", "Blog post", "Tips, news or seasonal picks."), j("page", "Blank page", "Start simple and add sections."))); }
  crumbs({ t: "Add", href: "#add" }, { project: "Project", post: "Blog post", page: "Blank page" }[kind]); const uniq = (d, t) => { const b = d + (slug(t) || "page"); let p = b + ".html", i = 2; while (pages().includes(p) || S.files.has(p)) p = `${b}-${i++}.html`; return p; }, need = (o) => { for (const [k, v] of o) if (!v) { toast(`${k} is needed.`, "bad"); return false; } return true; }, busy = (f) => async (e) => { e.preventDefault(); const b = $("button.primary:last-of-type", e.target); b.disabled = true; try { await f(); } catch (x) { toast(x.message, "bad"); } b.disabled = false; }, W = { w: 1600, h: 1200, ratio: 4 / 3 };
  if (kind === "project") { const t = inp(""), loc = inp("", { placeholder: "Tacoma, WA" }), yr = inp(String(new Date().getFullYear())), d = inp("", { rows: 3 }), work = h("select", {}, ["Stormwater", "Green roof", "Sports fields", "Golf", "Custom blending", "Trucking"].map((x) => h("option", {}, x))), on = h("select", {}, h("option", { value: "soil" }, "Soil Technologies projects"), h("option", { value: "sand" }, "Sand Products projects"), h("option", { value: "" }, "Don't list it yet")), hero = shotPicker("Main photo", { w: 2400, h: 1350, ratio: 16 / 9, hero: true, name: "Full screen at the top" }), more = shotPicker("More photos (up to 6)", { ...W, name: "Project photo" }, 6);
    return body.replaceChildren(head("Add a project"), h("form", { class: "card form", onsubmit: busy(async () => { if (!need([["Project name", t.value.trim()], ["Main photo", hero.list[0]], ["Description", d.value.trim()]])) return; const p = uniq("projects/", t.value), k = on.value || "soil", T = esc(t.value.trim()), fact = (a, b) => (b ? `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>` : ""), g = more.list, r = hero.list[0];
      await newPage(p, "projects/galaxy-field.html", `
    <header class="svhero"><div class="wrap svhero-grid"><div class="svhero-copy"><a class="crumb" href="../${k}.html#projects">&larr; Projects</a><h1 data-a="up">${T}</h1><p data-a="up">${esc(d.value.trim())}</p><dl class="shero-specs proj-specs" data-a="up">${fact("Location", loc.value.trim())}${fact("Year", yr.value.trim())}${fact("Work", work.value)}</dl></div><div class="svhero-media" data-a="clip">${im(p, r, undefined, 'fetchpriority="high"')}</div></div></header>
    ${g.length ? `<section class="pgal"><div class="pgal-grid pgal-full">${g.map((x) => `<figure data-a="clip">${im(p, x, "(max-width: 900px) 100vw, 50vw")}</figure>`).join("")}</div></section>` : ""}
    <section class="cta-band"><div class="wrap cta-inner" data-a="up"><div><div class="eyebrow">Have a similar project?</div><h2>Tell us about the spec, the site and the schedule.</h2></div><div class="cta-btns"><a class="btn btn-primary" href="../${k}.html#contact">Contact ${k === "sand" ? "Sand Products" : "Soil Technologies"}</a></div></div></section>
  `, { title: t.value.trim(), desc: d.value.trim().slice(0, 155), image: "../" + r.path });
      if (on.value) { const q = on.value + ".html"; await source(q); await putDraft(q, onMain(await read(q), (m) => { $("#projects .panels", m).insertAdjacentHTML("afterbegin", `<article class="panel">${im(q, r, "(max-width: 600px) 102vw, 100vw")}<div class="panel-scrim" aria-hidden="true"></div><div class="wrap panel-copy"><span class="panel-k">${esc([work.value, yr.value.trim()].filter(Boolean).join(" · "))}</span><h3><a class="panel-link" href="${p}">${T}</a></h3>${loc.value.trim() ? `<p>${esc(loc.value.trim())}</p>` : ""}<span class="panel-go">See the project &rarr;</span></div></article>`); })); }
      toast("Project page made. Look it over, then publish."); location.hash = `#edit/${p}`; }) }, field("Project name", t), h("div", { class: "two" }, field("Location", loc), field("Year", yr)), field("Type of work", work), field("What Walrath did", d, "Two or three sentences."), hero.el, more.el, field("List it on", on), h("button", { class: "btn primary" }, "Make the page"))); }
  if (kind === "post") { const t = inp(""), d = inp("", { rows: 2, maxlength: 200 }), w = inp("", { rows: 14 }), dt = inp(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), { type: "date" }), s = shotPicker("Main photo", { w: 1600, h: 1067, ratio: 1.5, name: "Blog photo" }), nu = h("input", { type: "checkbox", id: "nu" });
    return body.replaceChildren(head("Write a blog post", "The first post also creates the Blog page."), h("form", { class: "card form", onsubmit: busy(async () => { if (!need([["Title", t.value.trim()], ["Summary", d.value.trim()], ["The post", w.value.trim()], ["Main photo", s.list[0]]])) return; const p = uniq("blog/", t.value), r = s.list[0], day = new Date(dt.value + "T12:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
      await newPage(p, "projects/galaxy-field.html", `\n    <header class="svhero"><div class="wrap svhero-grid"><div class="svhero-copy"><a class="crumb" href="../blog.html">&larr; Blog</a><h1 data-a="up">${esc(t.value.trim())}</h1><p data-a="up">${day}</p></div><div class="svhero-media" data-a="clip">${im(p, r, undefined, 'fetchpriority="high"')}</div></div></header>\n    <section class="post"><div class="post-body">${paras(w.value)}</div></section>\n  `, { title: t.value.trim(), desc: d.value.trim(), image: "../" + r.path });
      if (!pages().includes("blog.html")) await newPage("blog.html", "join.html", `\n    <header class="svhero"><div class="wrap"><div class="svhero-copy"><h1 data-a="up">From the Walrath team</h1><p data-a="up">Planting tips, how-tos and seasonal picks.</p></div></div></header>\n    <section class="posts" aria-label="Posts"><div class="wrap"><div class="post-list"></div></div></section>\n  `, { title: "Blog", desc: "Planting tips, how-tos and seasonal picks from the Walrath team in Tacoma, Gig Harbor and Olympia." });
      await source("blog.html").catch(() => {}); await putDraft("blog.html", onMain(await read("blog.html"), (m) => { $(".post-list", m).insertAdjacentHTML("afterbegin", `<a class="post-card" href="${p}">${im("blog.html", r, "(max-width: 700px) 100vw, 33vw")}<span class="post-date">${day}</span><strong>${esc(t.value.trim())}</strong><span>${esc(d.value.trim())}</span></a>`); }));
      if (nu.checked) { await source("nursery.html"); await putDraft("nursery.html", onMain(await read("nursery.html"), (m) => { const b = $(".blog-intro", m); if (!b) return false; b.hidden = false; if (!$("a", b)) b.insertAdjacentHTML("beforeend", '<a class="text-link" href="blog.html">Read the blog &rarr;</a>'); })); }
      toast("Post made. Look it over, then publish."); location.hash = `#edit/${p}`; }) }, field("Title", t), field("Date", dt), field("Short summary", d, "One or two sentences, shown on the Blog page and in Google."), s.el, field("The post", w, "Leave an empty line between paragraphs. You can add photos and links afterward."), h("label", { class: "check", for: "nu" }, nu, "Show “Our blog” on the Nursery page"), h("button", { class: "btn primary" }, "Make the post"))); }
  const t = inp(""), d = inp("", { rows: 3 }); body.replaceChildren(head("Add a blank page"), h("form", { class: "card form", onsubmit: busy(async () => { if (!need([["Page name", t.value.trim()], ["Introduction", d.value.trim()]])) return; const p = uniq("", t.value); await newPage(p, "join.html", `\n    <header class="svhero"><div class="wrap"><div class="svhero-copy"><h1 data-a="up">${esc(t.value.trim())}</h1><p data-a="up">${esc(d.value.trim())}</p></div></div></header>\n  `, { title: t.value.trim(), desc: d.value.trim().slice(0, 155) }); toast("Page made. Use Add a section to build it, then add it to the Menu."); location.hash = `#edit/${p}`; }) }, field("Page name", t), field("Introduction", d), h("button", { class: "btn primary" }, "Make the page")));
};

window.WScreens({ h, $, $$, V, S, esc, slug, toast, dialog, confirmBox, field, inp, head, crumbs, read, source, warm, putDraft, putUp, upUrl, onMain, every, abs, rel, inner, nice, useShot, getHead, setHead, mapSite, pages, library, site, saveSite, pickPdf, paras, body: () => body });

/* ---------- history ---------- */
V.history = async () => {
  crumbs("History"); if (!S.configured) return body.replaceChildren(head("History"), h("p", { class: "card" }, "Every published change will be listed here, with a button to bring back an older version.")); const sel = h("select", { "aria-label": "Page", onchange: () => load() }, h("option", { value: "" }, "All changes"), groups().map(([g, ps]) => h("optgroup", { label: g }, ps.map((p) => h("option", { value: p }, nice(p)))))), out = h("div");
  body.replaceChildren(head("History", "Pick a page to bring back an older version of it.", sel), out);
  async function load() { const p = sel.value; out.replaceChildren(h("p", { class: "boot" }, "Loading…")); const { items } = await api("history", { q: p ? { path: p } : {} }); out.replaceChildren(items.length ? h("ul", { class: "list card" }, items.map((x, i) => h("li", {}, h("div", {}, h("b", {}, x.message), h("small", {}, `${new Date(x.when).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}${x.by ? ` by ${x.by}` : x.admin ? "" : " by Nautilus Digital"}`)), p && h("div", { class: "row" }, h("button", { type: "button", class: "btn sm", onclick: async () => preview(p, (await api("file", { q: { path: p, ref: x.id } })).content) }, "Look at it"), i > 0 && h("button", { type: "button", class: "btn sm", onclick: async () => { const f = await api("file", { q: { path: p, ref: x.id } }); await source(p); await putDraft(p, f.content); toast("Old version is in your draft. Publish to make it live."); location.hash = `#edit/${p}`; } }, "Bring it back"))))) : h("p", { class: "card" }, "No changes yet.")); } load();
};
V.help = async () => { crumbs("Help"); const q = (a, ...b) => h("details", { class: "card" }, h("summary", {}, h("b", {}, a)), b.map((x) => h("p", {}, x))); body.replaceChildren(head("Help"), q("How do I change words?", "Go to Pages, pick the page, then click the words and type. Press Esc when you're done."), q("How do I change a photo?", "Click the photo, then Replace photo. Choose any photo from your computer or phone. The tool crops it to fit, enlarges it if it's small, and sharpens it."), q("What size should photos be?", "You don't need to work it out. Each spot tells you its best size. As a rule, send the original photo from the camera or phone, not a copy from a text message or Facebook. Those copies are shrunk."), q("Can the tool rescue a really small or blurry photo?", "It helps a lot with photos that are a bit small. It can't invent detail that was never there, so a tiny or badly blurred photo will still look soft. The photo score tells you when that's the case."), q("When do visitors see my changes?", "Only after you press Review and publish. It takes about a minute to go live."), q("Where are my drafts?", "On the computer and browser you're using. Publish before switching computers."), q("I made a mistake.", "Before publishing, use Undo or Throw away changes. After publishing, go to History, pick the page and choose Bring it back."), q("How do I add or remove a product?", "Go to Products. Add a product builds its page and lists it at each yard you tick. To remove one, open it and choose Take it off the site. You can put it back later."), q("Can I post prices?", "Prices stay in each yard's online catalog, because they differ by area."), q("How do I turn the blog on?", "Go to Add a page or post, then Blog post. Tick “Show Our blog on the Nursery page”. It stays hidden until you do."), q("What can't I change here?", "The overall design, the calculator, form fields, and where each question guide answer leads. Ask Nautilus Digital for those.")); };

/* ---------- publish ---------- */
const b64 = (b) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.readAsDataURL(b); });
async function review() {
  typing.now(); await sleep(30); const L = [...S.drafts.entries()].filter(([p]) => p !== "sitemap.xml").sort(), kind = (p, d) => (d.remove ? "Will be deleted" : d.template ? "New page" : "Changed"), list = h("ul", { class: "list" }), note = inp("", { placeholder: "Example: New hours for Gig Harbor", maxlength: 120 }), stat = h("p", { class: "hint", role: "status" });
  const row = ([p, d]) => h("li", {}, h("div", {}, h("b", {}, p === "data/site.json" ? "Site details (announcement, locations, reviews, tracking)" : p === "api/_lib/forms.json" ? "Form emails" : nice(p) + (p.startsWith("olympia/") && p !== "olympia/index.html" ? " (Olympia)" : "")), h("small", {}, kind(p, d))), h("div", { class: "row" }, p.endsWith(".html") && !d.remove && h("button", { type: "button", class: "btn sm", onclick: () => preview(p, d.content) }, "Preview"), h("button", { type: "button", class: "btn sm", onclick: async () => { await dropDraft(p); L.splice(L.findIndex(([q]) => q === p), 1); L.length ? draw() : $("dialog.dlg").done(null); if (ED?.path === p) route(); } }, "Don't publish")));
  const draw = () => { const cut = L.length > 14 ? L.filter(([p, d]) => /^(materials|olympia)\//.test(p) && !d.template && !d.remove) : [], main = L.filter((x) => !cut.includes(x)); list.replaceChildren(main.map(row), cut.length > 0 && h("li", {}, h("details", { class: "grow" }, h("summary", {}, `${cut.length} material pages: changed`), h("ul", { class: "list" }, cut.map(row))))); }; draw();
  const all = L.map(([, d]) => d.content || "").join("\n"), stand = L.some(([p, d]) => /data-placeholder="ai"/.test(d.content || ""));
  await dialog("Review and publish", h("div", {}, h("p", {}, `${L.length} thing${L.length > 1 ? "s" : ""} will change on the live site.`), stand && h("p", { class: "warnline" }, "Some contact boxes still use stand-in faces, not real employees."), list, S.configured ? field("What did you change? (optional)", note, "Helps you find it later in History.") : h("p", { class: "warnline" }, "Practice mode: publishing isn't switched on yet."), stat), [["Keep editing", null], ["Publish now", async (btn) => {
    if (!S.configured) { toast("Publishing isn't switched on yet. Your draft is saved on this computer."); return; } btn.disabled = true; btn.textContent = "Publishing…"; const draft = new Map(S.drafts);
    try {
      const ups = uploadsIn([...draft.values()].map((d) => d.content || "").join("\n")).filter((p) => S.ups.has(p) && !S.files.has(p)), files = []; let n = 0;
      for (const p of ups) { stat.textContent = `Uploading file ${++n} of ${ups.length}…`; const { blob } = await api("upload", { body: { path: p, data: await b64(S.ups.get(p)) } }); files.push({ path: p, blob, baseSha: null }); }
      for (const [p, d] of draft) files.push(d.remove ? { path: p, remove: true, baseSha: d.baseSha } : { path: p, content: d.content, baseSha: d.baseSha, ...(d.template ? { template: d.template } : {}) }); stat.textContent = "Saving…";
      await api("publish", { body: { files, message: note.value.trim() || L.map(([p]) => (p === "data/site.json" ? "Site details" : nice(p))).slice(0, 4).join(", ") + (L.length > 4 ? ` and ${L.length - 4} more` : "") } });
      for (const [p, d] of draft) { S.cache.delete(p); if (S.drafts.get(p)?.at === d.at) await dropDraft(p); } await loadTree(); toast(S.local ? "Published to the local copy." : "Published. It'll be live in about a minute.", "good"); setTimeout(route, 50); return true;
    } catch (e) { btn.disabled = false; btn.textContent = "Publish now"; stat.textContent = ""; if (e.status === 409 && e.paths) { const r = await dialog("Someone else changed this too", h("div", {}, h("p", {}, "These changed on the site after you started:"), h("ul", {}, e.paths.map((p) => h("li", {}, nice(p)))), h("p", {}, "Whose version should win?")), [["Cancel", null], ["Use theirs, drop mine", "t"], ["Use mine", "m", "primary"]]); if (r) { for (const p of e.paths) { S.cache.delete(p); if (r === "t") await dropDraft(p); else if (S.drafts.has(p)) { const d = S.drafts.get(p), s = await source(p); d.baseSha = s.sha; await idb("readwrite", (x) => x.put(d, "d:" + p)); } } toast(r === "t" ? "Took their version." : "Ready. Press Publish now again."); if (!S.drafts.size) return true; } return; } toast(e.message, "bad"); }
  }, "primary"]], true);
}

/* ---------- start ---------- */
let cur = "";
async function route() { typing.now(); const id = decodeURIComponent(location.hash.slice(1)) || "home", [k, ...r] = id.split("/"); cur = id; ED = null; body.className = "view"; $(".layout").classList.remove("open"); $$(".side a[data-k]").forEach((a) => (a.dataset.k === (k === "edit" ? "pages" : k) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"))); window.scrollTo(0, 0); try { await (V[k] || V.home)(r.join("/")); } catch (e) { console.error(e); body.replaceChildren(h("p", { class: "card" }, e.message || "That didn't open. Try again.")); } }
window.addEventListener("unhandledrejection", (e) => { console.error(e.reason); toast("That didn't work. Your other changes are safe. Please try again.", "bad"); });
window.addEventListener("beforeunload", () => typing.now());
(async () => {
  try { const s = await fetch("/api/admin?action=status").then((r) => (r.ok ? r.json() : { configured: false })).catch(() => ({ configured: false })); Object.assign(S, { configured: s.configured, user: s.user, local: s.local, mail: s.mail }); if (S.configured && !S.user) await signIn(); await openDB(); await loadTree(); shell(); addEventListener("hashchange", route); route();
    read("supply.html").then((x) => { for (const m of x.matchAll(/<a href="(materials\/[^"]+\.html)">([^<]+)<\/a><\/li>/g)) { NAMES[m[1]] = plain(m[2]); NAMES[m[1].replace("materials", "olympia")] = plain(m[2]); } }).catch(() => {}); }
  catch (e) { console.error(e); app.replaceChildren(h("p", { class: "boot" }, "The admin couldn't start. Refresh the page, and if it keeps happening contact Nautilus Digital.")); }
})();
})();
