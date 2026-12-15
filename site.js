// TE Walrath v5: shared behaviour and motion.
// Order Now dropdown, scroll reveals, counters, parallax, hero zoom, fleet viewer,
// pinned horizontal scroll, hover image previews, project filters, prototype forms.
(() => {
  const doc = document.documentElement;
  doc.classList.add("js");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (min-width: 901px)").matches;

  /* ---------- Order Now dropdowns (the only way to the yard catalogs) ---------- */
  const dds = Array.from(document.querySelectorAll(".order-dd"));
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
      dd.classList.toggle("is-open", open);
      b.setAttribute("aria-expanded", String(open));
      if (open && e.detail === 0) dd.querySelector(".order-dd-menu a")?.focus({ preventScroll: true });
    });
    dd.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { closeAll(); b.focus(); }
    });
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".order-dd")) closeAll(); });
  // "Bark, soil or rock" path row on the homepage opens the nav Order Now menu
  document.querySelectorAll("[data-open-order]").forEach((el) => el.addEventListener("click", (e) => {
    e.stopPropagation();
    const target = document.querySelector(".hero .order-dd") || document.querySelector(".order-dd--nav");
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    setTimeout(() => target.querySelector(".order-dd-btn").click(), reduce ? 0 : 450);
  }));

  /* ---------- reveal on scroll ---------- */
  document.querySelectorAll("[data-a]").forEach((el) => {
    const sibs = Array.from(el.parentElement.children).filter((c) => c.hasAttribute("data-a"));
    if (sibs.length > 1) el.style.setProperty("--i", sibs.indexOf(el));
  });
  // Clip-revealed elements have no visible area until revealed, so watch their parent instead.
  const watch = new Map();
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    (watch.get(en.target) || []).forEach((el) => {
      el.classList.add("in");
      if (el.matches("[data-count]")) count(el);
    });
    io.unobserve(en.target);
  }), { rootMargin: "0px 0px -12% 0px", threshold: 0 });
  document.querySelectorAll("[data-a], [data-count]").forEach((el) => {
    if (reduce) { el.classList.add("in"); return; }
    const t = el.matches('[data-a="clip"]') ? el.parentElement : el;
    if (!watch.has(t)) { watch.set(t, []); io.observe(t); }
    watch.get(t).push(el);
  });

  /* ---------- counters ---------- */
  function count(el) {
    const to = +el.dataset.count, from = +(el.dataset.from || 0), suf = el.dataset.suffix || "";
    if (reduce) return;
    const t0 = performance.now(), dur = 1700;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(from + (to - from) * e) + suf;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- scroll-linked: parallax, hero zoom, horizontal pins ---------- */
  const para = Array.from(document.querySelectorAll("[data-parallax]"));
  const zooms = Array.from(document.querySelectorAll("[data-hero-zoom]"));
  const pins = Array.from(document.querySelectorAll(".hscroll")).map((sec) => ({
    sec, track: sec.querySelector(".hscroll-track"), bar: sec.querySelector(".hscroll-bar"),
  }));
  const pinOn = () => window.matchMedia("(min-width: 901px)").matches && !reduce;
  function sizePins() {
    pins.forEach((p) => {
      if (!pinOn()) { p.sec.style.height = ""; p.track.style.transform = ""; return; }
      const dist = Math.max(0, p.track.scrollWidth - window.innerWidth);
      p.dist = dist;
      p.sec.style.height = `${window.innerHeight - 58 + dist}px`;
    });
  }
  let ticking = false;
  function frame() {
    ticking = false;
    const vh = window.innerHeight;
    if (!reduce) {
      para.forEach((el) => {
        const box = el.parentElement.getBoundingClientRect();
        if (box.bottom < 0 || box.top > vh) return;
        const c = (box.top + box.height / 2 - vh / 2) / vh;
        el.style.transform = `translate3d(0, ${(-c * (+el.dataset.parallax) * 100).toFixed(2)}%, 0)`;
      });
      zooms.forEach((el) => {
        const y = Math.min(window.scrollY, vh);
        el.style.transform = `scale(${(1 + (y / vh) * 0.09).toFixed(4)})`;
      });
    }
    if (pinOn()) pins.forEach((p) => {
      const r = p.sec.getBoundingClientRect();
      const total = p.sec.offsetHeight - (vh - 58);
      const prog = Math.min(1, Math.max(0, (58 - r.top) / (total || 1)));
      p.track.style.transform = `translate3d(${-prog * p.dist}px, 0, 0)`;
      if (p.bar) p.bar.style.setProperty("--p", prog.toFixed(3));
    });
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => { sizePins(); onScroll(); });
  window.addEventListener("load", () => { sizePins(); frame(); });
  sizePins(); frame();

  /* ---------- trucking fleet viewer ---------- */
  const fleet = document.querySelector(".fleet");
  if (fleet) {
    const items = Array.from(fleet.querySelectorAll(".fleet-item"));
    const [a, b] = fleet.querySelectorAll(".fleet-img");
    let front = a, back = b, cur = "";
    items.forEach((it) => it.style.setProperty("--img", `url("${it.dataset.img}")`));
    const show = (it) => {
      const src = it.dataset.img;
      items.forEach((x) => x.classList.toggle("is-on", x === it));
      if (!a || src === cur) return;
      cur = src; back.src = src;
      const swap = () => { back.classList.add("is-on"); front.classList.remove("is-on"); [front, back] = [back, front]; };
      back.decode ? back.decode().then(swap, swap) : swap();
    };
    show(items[0]);
    const fio = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && show(e.target)), { rootMargin: "-45% 0px -45% 0px" });
    items.forEach((it) => { fio.observe(it); it.addEventListener("mouseenter", () => show(it)); });
  }

  /* ---------- hover image preview that follows the cursor (paths + project lists) ---------- */
  document.querySelectorAll(".plist-float").forEach((fl) => {
    if (!fine || reduce) return;
    const img = fl.querySelector("img");
    const rows = fl.parentElement.querySelectorAll("[data-img]");
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
    const loop = () => { x += (tx - x) * 0.18; y += (ty - y) * 0.18; fl.style.left = `${x}px`; fl.style.top = `${y}px`; raf = requestAnimationFrame(loop); };
    rows.forEach((r) => {
      r.addEventListener("mouseenter", (e) => { img.src = r.dataset.img; tx = x = e.clientX + 170; ty = y = e.clientY; fl.classList.add("on"); if (!raf) loop(); });
      r.addEventListener("mousemove", (e) => { tx = e.clientX + 170; ty = e.clientY; });
      r.addEventListener("mouseleave", () => { fl.classList.remove("on"); cancelAnimationFrame(raf); raf = 0; });
    });
  });

  /* ---------- project filters ---------- */
  document.querySelectorAll(".chips").forEach((group) => {
    const list = group.closest("section").querySelector(".plist");
    group.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      group.querySelectorAll(".chip").forEach((c) => c.classList.toggle("is-on", c === btn));
      list.querySelectorAll(".plist-row").forEach((r) => { r.hidden = btn.dataset.filter !== "all" && r.dataset.sector !== btn.dataset.filter; });
    });
  });

  /* ---------- video: only load/play when a source exists and motion is allowed ---------- */
  document.querySelectorAll("video").forEach((v) => {
    if (reduce || !v.querySelector("source")) { v.removeAttribute("autoplay"); return; }
    v.play?.().catch(() => {});
  });

  /* ---------- prototype forms ---------- */
  document.querySelectorAll("form[data-form]").forEach((form) => form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    form.querySelector(".form-status").textContent = "Thanks. This prototype form isn’t connected yet, so nothing was sent.";
  }));
})();
