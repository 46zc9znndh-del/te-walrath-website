// TE Walrath v6: shared behaviour. Kept small and event-driven so scrolling stays smooth.
// Order Now dropdowns · reveals · counters · fleet taps · timeline scroller · project tabs ·
// cursor previews · project filters · hero video · cookie consent gating analytics · prototype forms.
(() => {
  const doc = document.documentElement;
  doc.classList.add("js");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (min-width: 901px)").matches;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- Order Now dropdowns: the only way into the yard catalogs ---------- */
  const dds = $$(".order-dd");
  const closeAll = (except) => dds.forEach((d) => {
    if (d === except) return;
    d.classList.remove("is-open");
    d.querySelector(".order-dd-btn")?.setAttribute("aria-expanded", "false");
  });
  dds.forEach((dd) => {
    const b = dd.querySelector(".order-dd-btn");
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = !dd.classList.contains("is-open");
      closeAll(dd);
      if (open) {
        // open upward when the menu would be cut off by the hero or the bottom of the screen
        const m = dd.querySelector(".order-dd-menu"), r = b.getBoundingClientRect();
        let floor = window.innerHeight;
        for (let p = dd.parentElement; p && p !== document.body; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.overflowY !== "visible" || cs.overflow !== "visible") { floor = Math.min(floor, p.getBoundingClientRect().bottom); break; }
        }
        const need = (m ? m.scrollHeight : 0) + 12;
        dd.classList.toggle("order-dd--up", r.bottom + need > floor && r.top - need > 70);
      }
      dd.classList.toggle("is-open", open);
      b.setAttribute("aria-expanded", String(open));
      if (open && e.detail === 0) dd.querySelector(".order-dd-menu a")?.focus({ preventScroll: true });
    });
    dd.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeAll(); b.focus(); } });
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".order-dd")) closeAll(); });
  $$("[data-open-order]").forEach((el) => el.addEventListener("click", (e) => {
    e.stopPropagation();
    const target = document.querySelector(".hero .order-dd") || document.querySelector(".order-dd--nav");
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    setTimeout(() => target.querySelector(".order-dd-btn").click(), reduce ? 0 : 420);
  }));

  /* ---------- reveals (heroes animate on load via CSS, never wait on scroll) ---------- */
  $$("[data-a]").forEach((el) => {
    const sibs = Array.from(el.parentElement.children).filter((c) => c.hasAttribute("data-a"));
    if (sibs.length > 1) el.style.setProperty("--i", Math.min(sibs.indexOf(el), 5));
  });
  const reveal = (el) => {
    el.classList.add("in");
    if (el.matches("[data-count]")) count(el);
  };
  const watch = new Map();
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    const els = watch.get(en.target) || [];
    requestAnimationFrame(() => els.forEach(reveal));
    io.unobserve(en.target);
  }), { rootMargin: "0px 0px 15% 0px", threshold: 0 });
  $$("[data-a], [data-count]").forEach((el) => {
    if (reduce || el.closest("header")) { el.classList.add("in"); if (!reduce && el.matches("[data-count]")) count(el); return; }
    const t = el.matches('[data-a="clip"]') ? el.parentElement : el;
    if (!watch.has(t)) { watch.set(t, []); io.observe(t); }
    watch.get(t).push(el);
  });
  // load photos a screen ahead so reveals are instant
  const pre = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.querySelectorAll('img[loading="lazy"]').forEach((i) => (i.loading = "eager"));
    pre.unobserve(e.target);
  }), { rootMargin: "80% 0px" });
  // every section with lazy photos starts loading them well before it scrolls in (including hidden truck panels)
  $$('section').forEach((el) => { if (el.querySelector('img[loading="lazy"]')) pre.observe(el); });


  // fetch the next page as soon as someone reaches for its link, so it opens almost instantly
  if (HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
    const r = document.createElement("script"); r.type = "speculationrules";
    r.textContent = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: "/*" }, { not: { href_matches: "/admin*" } }, { not: { href_matches: "/*.pdf" } }] }, eagerness: "moderate" }] });
    document.head.append(r);
  } else {
    const seen = new Set();
    ["touchstart", "pointerover"].forEach((ev) => document.addEventListener(ev, (e) => {
      const a = e.target.closest && e.target.closest("a[href]"); if (!a || a.origin !== location.origin || a.pathname === location.pathname || /\.pdf$|^\/admin/.test(a.pathname) || seen.has(a.pathname)) return;
      seen.add(a.pathname); const l = document.createElement("link"); l.rel = "prefetch"; l.href = a.href; document.head.append(l);
    }, { passive: true }));
  }

  /* ---------- counters ---------- */
  function count(el) {
    if (el.dataset.yearsSince) el.dataset.count = new Date().getFullYear() - +el.dataset.yearsSince;
    if (!el.dataset.count) return;
    const to = +el.dataset.count, from = +(el.dataset.from || 0), suf = el.dataset.suffix || "";
    const dec = +(el.dataset.dec || 0);
    const fmt = (n) => (el.hasAttribute("data-comma") ? n.toLocaleString("en-US") : n.toFixed(dec)) + suf;
    if (reduce) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 1400;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      const v = from + (to - from) * e;
      el.textContent = fmt(dec ? v : Math.round(v));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- trucking fleet cards: hover on desktop, tap on touch ---------- */
  $$(".fcard").forEach((c) => {
    const list = c.querySelector(".fcard-list");
    const setLh = () => c.style.setProperty("--lh", `${list.offsetHeight + 10}px`);
    setLh(); addEventListener("resize", setLh, { passive: true });
    c.addEventListener("click", () => { if (!fine) { $$(".fcard.is-tapped").forEach((x) => x !== c && x.classList.remove("is-tapped")); c.classList.toggle("is-tapped"); } });
  });

  /* ---------- About timeline: native scroller + arrows + drag + progress ---------- */
  $$(".timeline-sec").forEach((sec) => {
    const track = sec.querySelector(".tl-track");
    const bar = sec.querySelector(".tl-bar span");
    const btns = $$(".tl-btn", sec);
    const step = () => (track.querySelector(".tl-card")?.offsetWidth || 300) + 20;
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      const vis = track.clientWidth / track.scrollWidth;
      const p = max > 0 ? track.scrollLeft / max : 0;
      if (bar) { bar.style.setProperty("--w", `${(vis * 100).toFixed(1)}%`); bar.style.setProperty("--x", `${(p * (1 / vis - 1) * 100).toFixed(1)}%`); }
      btns.forEach((b) => (b.disabled = +b.dataset.dir < 0 ? track.scrollLeft < 4 : track.scrollLeft > max - 4));
    };
    btns.forEach((b) => b.addEventListener("click", () => track.scrollBy({ left: +b.dataset.dir * step() * (innerWidth > 1200 ? 2 : 1) })));
    track.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
    addEventListener("resize", update, { passive: true });
    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); track.scrollBy({ left: step() }); }
      if (e.key === "ArrowLeft") { e.preventDefault(); track.scrollBy({ left: -step() }); }
    });
    if (fine) {
      let x0 = 0, s0 = 0, down = false, moved = false;
      track.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") return; down = true; moved = false; x0 = e.clientX; s0 = track.scrollLeft; });
      addEventListener("pointermove", (e) => {
        if (!down) return;
        const dx = e.clientX - x0;
        if (!moved && Math.abs(dx) > 5) { moved = true; track.classList.add("is-drag"); }
        if (moved) track.scrollLeft = s0 - dx;
      });
      addEventListener("pointerup", () => {
        if (!down) return; down = false;
        if (moved) { track.classList.remove("is-drag"); const i = Math.round(track.scrollLeft / step()); track.scrollTo({ left: i * step() }); }
      });
    }
    update(); addEventListener("load", update);
  });

  /* ---------- Landscape Supply project tabs + yard strip ---------- */
  $$(".ptabs").forEach((tabs) => {
    const panes = $$(".ppane", tabs.parentElement);
    tabs.addEventListener("click", (e) => {
      const t = e.target.closest(".ptab"); if (!t) return;
      $$(".ptab", tabs).forEach((x) => { x.classList.toggle("is-on", x === t); x.setAttribute("aria-selected", String(x === t)); });
      panes.forEach((p) => p.classList.toggle("is-on", p.dataset.pane === t.dataset.tab));
    });
  });
  $$(".yardstrip [data-yard]").forEach((a) => a.addEventListener("click", () => {
    document.querySelector(`.yard-tab[data-index="${a.dataset.yard}"]`)?.click();
  }));

  /* ---------- cursor-following previews (desktop only) ---------- */
  $$(".plist-float").forEach((fl) => {
    if (!fine || reduce) return;
    const im = fl.querySelector("img");
    const rows = $$("[data-img]", fl.parentElement);
    rows.forEach((r) => { const i = new Image(); i.src = r.dataset.img; }); // warm cache so previews never flash
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
    const loop = () => { x += (tx - x) * 0.2; y += (ty - y) * 0.2; fl.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`; raf = requestAnimationFrame(loop); };
    rows.forEach((r) => {
      r.addEventListener("mouseenter", (e) => { im.src = r.dataset.img; tx = x = e.clientX + 170; ty = y = e.clientY; fl.classList.add("on"); if (!raf) loop(); });
      r.addEventListener("mousemove", (e) => { tx = e.clientX + 170; ty = e.clientY; });
      r.addEventListener("mouseleave", () => { fl.classList.remove("on"); cancelAnimationFrame(raf); raf = 0; });
    });
  });

  /* ---------- project filters ---------- */
  $$(".chips").forEach((group) => {
    const list = group.closest("section").querySelector(".plist");
    group.addEventListener("click", (e) => {
      const b = e.target.closest(".chip"); if (!b) return;
      $$(".chip", group).forEach((c) => c.classList.toggle("is-on", c === b));
      $$(".plist-row", list).forEach((r) => { r.hidden = b.dataset.filter !== "all" && r.dataset.sector !== b.dataset.filter; });
    });
  });

  /* ---------- hero video: play only while visible, never under reduced motion ---------- */
  $$("video").forEach((v) => {
    if (reduce || !v.querySelector("source")) return;
    // fade in only once real frames are playing, so the poster never jumps or flashes black
    v.addEventListener("playing", () => requestAnimationFrame(() => v.classList.add("is-playing")), { once: true });
    // the photo shows first; the clip starts downloading only after the page has finished loading
    const c = navigator.connection; if (c && (c.saveData || /2g|3g/.test(c.effectiveType || ""))) return;
    const start = () => new IntersectionObserver(([en]) => { en.isIntersecting ? v.play().catch(() => {}) : v.pause(); }, { threshold: 0.25 }).observe(v);
    document.readyState === "complete" ? start() : window.addEventListener("load", start, { once: true });
  });

  /* ---------- cookie consent → analytics only after "Accept" ---------- */
  let GTM_ID = ""; // set in /admin > Tracking and email list
  const track = (event, o = {}) => { if (window.__gtm) window.dataLayer.push({ event, ...o }); };
  const KEY = "walrath-consent";
  const store = { get: () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set: (v) => { try { localStorage.setItem(KEY, v); } catch {} } };
  const loadGTM = () => {
    if (!GTM_ID || window.__gtm) return; window.__gtm = 1;
    window.dataLayer = window.dataLayer || []; window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    const s = document.createElement("script"); s.async = true; s.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`; document.head.append(s);
  };
  const showConsent = () => {
    if (document.querySelector(".consent")) return;
    const el = document.createElement("div");
    el.className = "consent"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Cookie preferences");
    el.innerHTML = '<p>We use cookies to understand how the site is used and improve it. You can accept or decline analytics cookies.</p><div class="consent-btns"><button type="button" class="btn btn-primary" data-c="yes">Accept</button><button type="button" class="btn btn-outline" data-c="no" style="color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.5)">Decline</button></div>';
    document.body.append(el); requestAnimationFrame(() => el.classList.add("on"));
    el.addEventListener("click", (e) => {
      const c = e.target.closest("[data-c]"); if (!c) return;
      store.set(c.dataset.c); if (c.dataset.c === "yes") loadGTM();
      el.classList.remove("on"); setTimeout(() => el.remove(), 500);
    });
  };
  const choice = store.get();
  window.WSITE?.then((d) => { const id = d?.tracking?.gtm || ""; if (/^GTM-[A-Z0-9]+$/.test(id)) GTM_ID = id; if (store.get() === "yes") loadGTM(); });
  if (!choice) setTimeout(showConsent, 1200);
  // the actions Walrath asked to measure, sent to Tag Manager only after a visitor accepts cookies
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("a[href]"); if (!a) return; const u = a.href, yard = a.dataset.yard || (/^https:\/\/(tacoma|olympia|gigharbor)\.tewalrath/.exec(u) || [])[1];
    if (/\.tewalrath\.com\/(catalog|product|category)/.test(u)) track("order_click", { yard, link: u }); else if (/^tel:/.test(u)) track("phone_click", { phone: u.slice(4) }); else if (/^mailto:/.test(u)) track("email_click"); else if (/google\.[a-z]+\/maps|goo\.gl\/maps|maps\.app/.test(u)) track("directions_click", { link: u }); else if (/\.pdf($|\?)/.test(u)) track("document_download", { file: u.split("/").pop() }); else if (a.closest(".job, .jobs-all")) track("job_apply_click", { job: a.closest(".job")?.querySelector(".job-t")?.textContent });
  });
  $$("[data-cookie-settings]").forEach((b) => b.addEventListener("click", showConsent));

/* ---------- contact forms and email signup ---------- */
  const opened = Date.now();
  $$("form[data-form]").forEach((form) => {
    const hp = document.createElement("input"); hp.name = "website"; hp.tabIndex = -1; hp.autocomplete = "off"; hp.setAttribute("aria-hidden", "true"); hp.style.cssText = "position:absolute;left:-9999px;width:1px;height:1px"; form.append(hp);
    form.addEventListener("submit", async (e) => {
      e.preventDefault(); if (!form.checkValidity()) { form.reportValidity(); return; }
      const say = form.querySelector(".form-status"), btn = form.querySelector("[type=submit]"), d = await window.WSITE, phone = d?.office?.phone || "(253) 531-7499", v = (n) => form.elements[n]?.value || "", kind = form.dataset.form; if (btn.disabled) return;
      const news = kind === "newsletter", k = d?.klaviyo || {}, sorry = news ? "Email signup isn’t open yet. Please check back soon." : `We couldn’t send that. Please call ${phone}.`;
      btn.disabled = true; say.textContent = "Sending…";
      try {
        let ok;
        if (news) {
          if (!k.key || !k.list) throw 0; if (hp.value) return;
          ok = (await fetch(`https://a.klaviyo.com/client/subscriptions?company_id=${encodeURIComponent(k.key)}`, { method: "POST", headers: { "content-type": "application/vnd.api+json", revision: "2024-10-15" }, body: JSON.stringify({ data: { type: "subscription", attributes: { profile: { data: { type: "profile", attributes: { email: v("email") } } } }, relationships: { list: { data: { type: "list", id: k.list } } } } }) })).ok;
        } else {
          const fields = [...form.querySelectorAll(".field")].map((l) => { const i = l.querySelector("input, select, textarea"); return [l.querySelector("span").textContent.replace(" (optional)", ""), i.tagName === "SELECT" ? i.selectedOptions[0].textContent : i.value]; });
          const r = await fetch("/api/form", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ form: kind, topic: v("topic"), name: v("name"), email: v("email"), website: hp.value, took: Date.now() - opened, page: location.pathname, fields }) });
          if (r.status === 400) { say.textContent = (await r.json()).error; return; } ok = r.ok;
        }
        if (!ok) throw 0; form.reset(); say.textContent = news ? "Thanks for signing up. If you get a confirmation email, click the link in it." : "Thanks, your message was sent. We’ll be in touch."; track(news ? "newsletter_signup" : "form_submit", { form: kind });
      } catch { say.textContent = sorry; } finally { btn.disabled = false; }
    });
  });
})();

/* ===== v8 · remember my yard, mini calculator, map routes ===== */
(function () {
  var KEY = 'tew-yard', NAMES = { gigharbor: 'Gig Harbor', tacoma: 'Tacoma', olympia: 'Olympia' };
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {} }
  function paint() {
    var y = get();
    document.querySelectorAll('.order-dd [role="menu"], .order-dd-menu').forEach(function (menu) {
      var mine = y && menu.querySelector('a[data-yard="' + y + '"]');
      menu.querySelectorAll('a[data-yard]').forEach(function (a) { a.classList.toggle('is-mine', a === mine); });
      var first = menu.querySelector('a[data-yard]');
      if (mine && first !== mine) menu.insertBefore(mine, first);
    });
    document.querySelectorAll('[data-my-yard-line]').forEach(function (el) {
      el.hidden = !y || !NAMES[y];
      var n = el.querySelector('[data-my-yard-name]'); if (n && y) n.textContent = NAMES[y] || '';
    });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-yard]');
    if (a) { set(a.getAttribute('data-yard')); setTimeout(paint, 300); }
    if (e.target.closest && e.target.closest('[data-yard-reset]')) { set(null); paint(); }
  });
  paint();

  document.querySelectorAll('[data-calc]').forEach(function (f) {
    var out = f.querySelector('[data-c="out"]');
    function calc() {
      var v = function (k) { return parseFloat(f.querySelector('[data-c="' + k + '"]').value) || 0; };
      var cy = v('l') * v('w') * (v('d') / 12) / 27;
      out.textContent = cy >= 10 ? Math.round(cy) : cy.toFixed(1);
    }
    f.addEventListener('submit', function (e) { e.preventDefault(); });
    f.addEventListener('input', calc); calc();
  });

  var maps = document.querySelectorAll('.map-routes');
  if ('IntersectionObserver' in window && maps.length) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { threshold: 0.25 });
    maps.forEach(function (m) { io.observe(m.closest('svg') || m); });
  } else maps.forEach(function (m) { m.classList.add('is-in'); });
})();

/* ===== v8.2 · fleet explorer ===== */
(function () {
  document.querySelectorAll('[data-fx-root]').forEach(function (root) {
    var tabs = [].slice.call(root.querySelectorAll('.fx-tab'));
    function show(slug) {
      tabs.forEach(function (t) { var on = t.getAttribute('data-fx') === slug; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', on); });
      root.querySelectorAll('.fx-panel').forEach(function (p) { p.classList.toggle('is-on', p.getAttribute('data-fx-panel') === slug); });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(t.getAttribute('data-fx')); });
      t.addEventListener('mouseenter', function () { if (matchMedia('(hover: hover)').matches) show(t.getAttribute('data-fx')); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        if (d) { e.preventDefault(); var n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); show(n.getAttribute('data-fx')); }
      });
    });
  });
})();

/* ===== v8.4 · meandering timeline: a road through every dot, drawn as you scroll ===== */
(function () {
  var root = document.querySelector('[data-mz]'); if (!root) return;
  var svg = root.querySelector('.mz-svg'), track = svg.querySelector('.mz-track'), line = svg.querySelector('.mz-line');
  var items = [].slice.call(root.querySelectorAll('.mz-item, .mz-end'));
  var len = 0, ticking = false, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function c(el, b) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2 - b.left, r.top + r.height / 2 - b.top, r.top - b.top, r.bottom - b.top]; }
  function f(n) { return n.toFixed(1); }
  function build() {
    var b = root.getBoundingClientRect(), mobile = innerWidth <= 820;
    svg.setAttribute('viewBox', '0 0 ' + b.width + ' ' + b.height);
    var dots = items.map(function (it) { return c(it.querySelector('.mz-dot'), b); });
    var boxes = items.map(function (it) { var r = it.getBoundingClientRect(); return [r.top - b.top, r.bottom - b.top]; });
    var d = 'M' + f(dots[0][0]) + ' ' + f(Math.max(0, dots[0][1] - 140)) + ' L' + f(dots[0][0]) + ' ' + f(dots[0][1]);
    for (var i = 1; i < dots.length; i++) {
      var a = dots[i - 1], z = dots[i];
      if (mobile || Math.abs(a[0] - z[0]) < 4) { d += ' L' + f(z[0]) + ' ' + f(z[1]); continue; }
      // run down the outer lane, cross the page in the gap between the two years, then down the other lane
      var gy = (boxes[i - 1][1] + boxes[i][0]) / 2, r = Math.min(56, (boxes[i][0] - boxes[i - 1][1]) / 2 - 4, Math.abs(z[0] - a[0]) / 2);
      var dir = z[0] > a[0] ? 1 : -1, sag = 10;
      d += ' L' + f(a[0]) + ' ' + f(gy - r) +
           ' Q' + f(a[0]) + ' ' + f(gy) + ' ' + f(a[0] + dir * r) + ' ' + f(gy) +
           ' C' + f(a[0] + dir * (r + (Math.abs(z[0] - a[0]) - 2 * r) * .35)) + ' ' + f(gy + sag) + ' ' + f(z[0] - dir * (r + (Math.abs(z[0] - a[0]) - 2 * r) * .35)) + ' ' + f(gy - sag) + ' ' + f(z[0] - dir * r) + ' ' + f(gy) +
           ' Q' + f(z[0]) + ' ' + f(gy) + ' ' + f(z[0]) + ' ' + f(gy + r) +
           ' L' + f(z[0]) + ' ' + f(z[1]);
    }
    track.setAttribute('d', d); line.setAttribute('d', d);
    len = line.getTotalLength();
    line.style.strokeDasharray = len + ' ' + len;
    draw();
  }
  function draw() {
    ticking = false;
    var b = root.getBoundingClientRect(), target = innerHeight * .6 - b.top;
    var p = reduce ? 1 : Math.min(1, Math.max(0, target / b.height));
    // follow the road: find the length whose point sits at the reading line
    var lo = 0, hi = len;
    if (!reduce && p > 0 && p < 1) { for (var k = 0; k < 18; k++) { var mid = (lo + hi) / 2; if (line.getPointAtLength(mid).y < target) lo = mid; else hi = mid; } } else lo = p * len;
    line.style.strokeDashoffset = f(len - lo);
    items.forEach(function (it) { var r = it.querySelector('.mz-dot').getBoundingClientRect(); it.classList.toggle('is-lit', r.top + r.height / 2 - b.top <= target + 2 || reduce); });
  }
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
  var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(build, 120); });
  root.querySelectorAll('img').forEach(function (im) { if (!im.complete) im.addEventListener('load', function () { clearTimeout(rt); rt = setTimeout(build, 80); }, { once: true }); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  build();
})();

/* ===== v10 · announcement bar, controlled from /admin ===== */
window.WSITE?.then((d) => {
  const a = d && d.announcement; if (!a || !a.on || !a.text) return;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
  if ((a.start && today < a.start) || (a.end && today > a.end)) return;
  const bar = document.createElement("div"); bar.className = `site-note site-note--${a.tone === "red" ? "red" : "dark"}`; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Announcement");
  const p = document.createElement("p"); p.textContent = a.text;
  if (a.link && /^(https?:|tel:|mailto:|[\w/#.-]+$)/i.test(a.link) && !/^javascript/i.test(a.link)) { const l = document.createElement("a"); l.href = /^(https?:|tel:|mailto:|\/)/i.test(a.link) ? a.link : `/${a.link}`; l.textContent = a.linkText || "Learn more"; p.append(" ", l); }
  bar.append(p); document.querySelector(".skip-link")?.after(bar);
});

/* ===== v11 · customer reviews, added in /admin. Nothing shows until there is one ===== */
window.WSITE?.then((d) => {
  const L = d && d.reviews, box = document.querySelector("[data-reviews]"); if (!box || !Array.isArray(L) || !L.length) return;
  const ul = box.querySelector(".rev-list"), el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; n.textContent = x || ""; return n; };
  L.slice(0, 6).forEach((r) => { const li = document.createElement("li"), s = el("div", "rev-stars", "★★★★★"); s.setAttribute("role", "img"); s.setAttribute("aria-label", "5 out of 5 stars"); li.append(s, el("blockquote", "", r.text), el("p", "rev-by", [r.name, r.from].filter(Boolean).join(", "))); ul.append(li); });
  if (/^https:\/\//.test(d.reviewsLink || "")) { const a = box.querySelector(".rev-more"); a.href = d.reviewsLink; a.hidden = false; } box.hidden = false;
});
