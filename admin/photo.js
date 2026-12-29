// Walrath photo tool: fits any photo to the exact spot it's going in, and cleans it up on the way.
// Everything runs in the browser. Nothing is sent to a third party.
(() => {
  const C = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  const ctx = (c, o) => { const x = c.getContext("2d", o); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; return x; };
  const copy = (c) => { const n = C(c.width, c.height); ctx(n).drawImage(c, 0, 0); return n; };
  const tick = () => new Promise((r) => setTimeout(r, 0));

  async function open(src) {
    let bmp;
    try {
      const blob = src instanceof Blob ? src : await fetch(src).then((r) => { if (!r.ok) throw 0; return r.blob(); });
      if (/svg/.test(blob.type)) throw 0;
      bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
    } catch { const n = src.name || ""; throw new Error(/\.hei[cf]$/i.test(n) ? "This is an iPhone HEIC photo, which this browser can't open. Upload it straight from the iPhone, or save it as a JPG first." : "This photo couldn't be opened. Use a JPG, PNG or WebP photo."); }
    const k = Math.min(1, 5000 / Math.max(bmp.width, bmp.height)), c = C(bmp.width * k, bmp.height * k);
    ctx(c).drawImage(bmp, 0, 0, c.width, c.height); c.orig = [bmp.width, bmp.height]; bmp.close?.(); return c;
  }
  // step down by halves: far cleaner than one big jump
  function resize(src, w, h) {
    let c = src; w = Math.round(w); h = Math.round(h);
    while (c.width > w * 2 && c.height > h * 2) { const n = C(c.width / 2, c.height / 2); ctx(n).drawImage(c, 0, 0, n.width, n.height); c = n; }
    const n = C(w, h); ctx(n).drawImage(c, 0, 0, n.width, n.height); return n;
  }
  const gray = (c) => { const d = ctx(c, { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, g = new Float32Array(d.length / 4); for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114; return g; };
  // plain white or black frames that were saved into the photo
  function findBorder(c) {
    const s = resize(c, Math.min(c.width, 1000), Math.min(c.height, c.height * Math.min(1, 1000 / c.width))), w = s.width, h = s.height, g = gray(s), k = c.width / w;
    const flat = (vals) => { let m = 0; for (const v of vals) m += v; m /= vals.length; let d = 0; for (const v of vals) d += (v - m) ** 2; return Math.sqrt(d / vals.length) < 7 && (m > 244 || m < 9); };
    const row = (y) => g.subarray(y * w, y * w + w), col = (x) => Float32Array.from({ length: h }, (_, y) => g[y * w + x]);
    const run = (get, n, max) => { let i = 0; while (i < max && flat(get(i))) i++; return i >= max ? 0 : i ? i + 2 : 0; };
    const t = run(row, h, h * .15), b = run((i) => row(h - 1 - i), h, h * .15), l = run(col, w, w * .15), r = run((i) => col(w - 1 - i), w, w * .15);
    // a white sky or floor on ONE side isn't a frame, so need two opposite sides
    const X = l && r ? [l, r] : [0, 0], Y = t && b ? [t, b] : [0, 0];
    return X[0] || Y[0] ? { l: X[0] * k, r: X[1] * k, t: Y[0] * k, b: Y[1] * k } : null;
  }
  const cut = (c, b) => { const n = C(c.width - b.l - b.r, c.height - b.t - b.b); ctx(n).drawImage(c, -b.l, -b.t); n.orig = c.orig; return n; };
  // how crisp the sharpest parts of the photo are (so a soft background doesn't count against it)
  function crispness(c) {
    const s = resize(c, 720, 720 * c.height / c.width), w = s.width, h = s.height, g = gray(s), T = 8, sc = [];
    for (let ty = 0; ty < T; ty++) for (let tx = 0; tx < T; tx++) {
      let n = 0, m = 0, q = 0; const x0 = Math.max(1, tx * w / T | 0), x1 = Math.min(w - 1, (tx + 1) * w / T | 0), y0 = Math.max(1, ty * h / T | 0), y1 = Math.min(h - 1, (ty + 1) * h / T | 0);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w + x, v = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i]; n++; m += v; q += v * v; }
      sc.push(q / n - (m / n) ** 2);
    }
    sc.sort((a, b) => b - a); return sc.slice(0, 10).reduce((a, b) => a + b) / 10;
  }
  // finds the busiest, most colorful part of the photo so the crop keeps the subject
  function subject(c, ratio) {
    const w = 120, h = Math.max(8, Math.round(w * c.height / c.width)), s = resize(c, w, h), d = ctx(s).getImageData(0, 0, w, h).data, g = gray(s), e = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, p = i * 4, mx = Math.max(d[p], d[p + 1], d[p + 2]), mn = Math.min(d[p], d[p + 1], d[p + 2]); e[i] = Math.abs(g[i + 1] - g[i - 1]) + Math.abs(g[i + w] - g[i - w]) + (mx - mn) * .35 + (d[p] > 95 && d[p] > d[p + 1] * 1.12 && d[p + 1] > d[p + 2] ? 14 : 0); }
    const cw = Math.min(w, h * ratio), ch = Math.min(h, w / ratio); let best = -1, at = [.5, .5];
    for (let i = 0; i <= 20; i++) { const ox = (w - cw) * i / 20, oy = (h - ch) * i / 20; let sum = 0; for (let y = oy | 0; y < oy + ch - .5; y++) for (let x = ox | 0; x < ox + cw - .5; x++) sum += e[Math.min(h - 1, y) * w + Math.min(w - 1, x)]; sum *= 1 - Math.abs(i / 20 - .5) * .25; if (sum > best) { best = sum; at = [(ox + cw / 2) / w, (oy + ch / 2) / h]; } if (cw >= w && ch >= h) break; }
    return at;
  }
  function sharpen(c, amt) {
    if (amt <= 0) return c; const w = c.width, h = c.height, x = ctx(c, { willReadFrequently: true }), im = x.getImageData(0, 0, w, h), d = im.data, b = C(w, h), bx = ctx(b); bx.imageSmoothingQuality = "high"; const half = C(Math.max(1, w >> 1), Math.max(1, h >> 1)); ctx(half).drawImage(c, 0, 0, half.width, half.height); bx.drawImage(half, 0, 0, w, h); /* a soft copy, made in a way Safari supports */
    if (bx.filter !== "blur(1.1px)") { const t = resize(c, w / 2, h / 2); bx.drawImage(t, 0, 0, w, h); }
    const s = bx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { const v = d[i + k] - s[i + k]; if (v > 2 || v < -2) d[i + k] = d[i + k] + v * amt; }
    x.putImageData(im, 0, 0); return c;
  }
  function tone(c, bright, auto) {
    if (!auto && !bright) return c; const x = ctx(c, { willReadFrequently: true }), im = x.getImageData(0, 0, c.width, c.height), d = im.data; let lo = 0, hi = 255, gam = 1;
    if (auto) { const H = new Uint32Array(256); let n = 0, sum = 0; for (let i = 0; i < d.length; i += 16) { const v = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; H[v]++; n++; } let a = 0; for (let v = 0; v < 256; v++) { a += H[v]; if (a > n * .006) { lo = v; break; } } a = 0; for (let v = 255; v > 0; v--) { a += H[v]; if (a > n * .006) { hi = v; break; } } lo = Math.min(lo, 40) * .85; hi = Math.max(hi, 200); hi += (255 - hi) * .15; for (let v = 0; v < 256; v++) sum += H[v] * Math.min(1, Math.max(0, (v - lo) / (hi - lo))); const m = sum / n; if (m < .4) gam = Math.max(.72, Math.log(.44) / Math.log(Math.max(.05, m))); }
    const L = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) L[v] = 255 * Math.pow(Math.min(1, Math.max(0, (v - lo) / (hi - lo))), gam * Math.pow(2, -bright / 60));
    for (let i = 0; i < d.length; i += 4) { d[i] = L[d[i]]; d[i + 1] = L[d[i + 1]]; d[i + 2] = L[d[i + 2]]; } x.putImageData(im, 0, 0); return c;
  }

  /* ---------- AI enlarging (ESRGAN, loaded only when a photo needs it) ---------- */
  const script = (u) => new Promise((ok, no) => { if (document.querySelector(`script[data-u="${u}"]`)) return ok(); const s = document.createElement("script"); s.src = u; s.dataset.u = u; s.onload = ok; s.onerror = () => { s.remove(); no(new Error("load")); }; document.head.append(s); });
  const ups = {};
  async function enlarge(c, progress, signal) {
    const V = "/admin/vendor/", m = c.width * c.height < 45e4 ? "medium" : "slim";
    await script(V + "tf-4.11.0.min.js"); await script(V + "upscaler.min.js"); await script(`${V}${m}/x2.min.js`); await tf.ready();
    const model = m === "medium" ? ESRGANMedium2x : ESRGANSlim2x;
    const u = (ups[m] ||= new Upscaler({ model: { ...model, path: `${V}${m}/model.json` } }));
    const flat = C(c.width, c.height), fx = ctx(flat); fx.fillStyle = "#fff"; fx.fillRect(0, 0, c.width, c.height); fx.drawImage(c, 0, 0);
    const t = await u.upscale(flat, { output: "tensor", patchSize: 96, padding: 6, awaitNextFrame: true, signal, progress: (p) => progress?.(p) });
    const n = C(c.width * 2, c.height * 2), o = tf.tidy(() => t.clipByValue(0, 255).round().toInt()); await tf.browser.toPixels(o, n); t.dispose(); o.dispose(); n.orig = c.orig; return n;
  }
  const canEncode = C(1, 1).toDataURL("image/webp").startsWith("data:image/webp") ? "image/webp" : "image/jpeg";
  const toBlob = (c, type, q) => new Promise((ok) => c.toBlob(ok, type, q));
  async function encode(c, alpha, cap) { const type = canEncode === "image/webp" ? canEncode : alpha ? "image/png" : "image/jpeg"; let q = .86, b = await toBlob(c, type, q); while (type !== "image/png" && b.size > cap && q > .6) { q -= .06; b = await toBlob(c, type, q); } return b; }
  const hasAlpha = (c) => { const s = resize(c, 60, 60 * c.height / c.width), d = ctx(s).getImageData(0, 0, s.width, s.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 245) return true; return false; };

  // plain-language score for a photo in a spot
  function grade(px, need, crisp) {
    const k = px / need, soft = crisp !== undefined && crisp < 45;
    if (k < .3) return { level: "bad", label: "Much too small", tip: "Use a bigger original if you can find one. Enlarging helps, but it can't bring back detail that was never there." };
    if (k < .62) return { level: "warn", label: "Small", tip: "It will be enlarged and sharpened to fit. A bigger original would look even better." };
    if (soft) return { level: "warn", label: "A little blurry", tip: "The photo itself looks out of focus. Sharpening helps, but a clearer photo would look better." };
    if (k < .98) return { level: "ok", label: "Good", tip: "Slightly under the ideal size. It will be enlarged to fit." };
    return { level: "great", label: "Great", tip: "Plenty of detail for this spot." };
  }

  /* ---------- the window ---------- */
  function edit({ source, spot, alt = "", phone, title = "Fit this photo", library }) {
    const h = window.WA.h; return new Promise((done) => {
      const fixed = !!spot.ratio, R0 = spot.ratio; let raw, base, before, border, alpha = false, busy = null, tok = 0;
      const s = { zoom: 1, cx: .5, cy: .5, rot: 0, tilt: 0, flip: false, whole: false, auto: false, bright: 0, sharp: 1, px: .5, py: .5, trimmed: false, big: false, nat: 0, crisp: 0 };
      const stage = h("canvas", { class: "ph-stage", tabindex: 0, "aria-label": "Photo. Drag to move it, or use the arrow keys." }), ph = h("canvas", { class: "ph-phone", "aria-label": "Phone preview. Drag to move." });
      const q = {}, el = (k, n) => (q[k] = n);
      const file = h("input", { type: "file", accept: "image/*", hidden: true, onchange: (e) => e.target.files[0] && load(e.target.files[0]) });
      const sl = (label, k, min, max, step, fmt) => { const o = h("output"), i = h("input", { type: "range", min, max, step, value: s[k], "aria-label": label, oninput: () => { s[k] = +i.value; if (k === "tilt") rebuild(); draw(); } }); q[k] = { set: () => { i.value = s[k]; o.textContent = fmt ? fmt(s[k]) : ""; } }; return h("label", { class: "ph-sl" }, h("span", {}, label), i, o); };
      const seg = (k, opts, onset) => { const b = opts.map(([v, t]) => h("button", { type: "button", onclick: () => { s[k] = v; onset?.(); draw(); } }, t)); q["seg_" + k] = () => b.forEach((x, i) => x.setAttribute("aria-pressed", String(s[k] === opts[i][0]))); return h("div", { class: "seg" }, b); };
      const altIn = h("textarea", { rows: 2, id: "ph-alt", maxlength: 160, placeholder: "Example: Red Walrath dump truck unloading gravel" }, alt);
      const dlg = h("dialog", { class: "ph", "aria-label": title, oncancel: (e) => { e.preventDefault(); close(null); } },
        h("header", {}, h("div", {}, h("h2", {}, title), h("p", {}, spot.name ? `${spot.name}. ` : "", h("b", {}, `Best size: ${spot.w} × ${spot.h || "any height"} pixels or larger.`), " Any size works. This tool will fit it.")), h("button", { class: "x", type: "button", "aria-label": "Close", onclick: () => close(null) }, "×")),
        el("pick", h("div", { class: "ph-pick" }, h("button", { type: "button", class: "drop", onclick: () => file.click() }, h("b", {}, "Choose a photo"), h("span", {}, "or drag one here. JPG, PNG or WebP, straight from your phone or camera.")), library && h("button", { type: "button", class: "btn", onclick: async () => { const f = await library(); if (f) load(f); } }, "Use a photo already on the site"))),
        el("work", h("div", { class: "ph-work", hidden: true },
          h("div", { class: "ph-left" }, h("div", { class: "ph-frame" }, stage, el("prog", h("div", { class: "ph-prog", hidden: true }, h("b"), h("progress", { max: 1, value: 0 }), h("button", { type: "button", class: "btn sm", onclick: () => busy?.abort() }, "Skip")))),
            h("div", { class: "ph-under" }, el("zoomrow", sl("Zoom", "zoom", 1, 4, .01)), el("cmp", h("button", { type: "button", class: "btn sm", hidden: true, onpointerdown: () => cmp(true), onpointerup: () => cmp(false), onpointerleave: () => cmp(false), onkeydown: (e) => (e.key === " " || e.key === "Enter") && cmp(true), onkeyup: () => cmp(false) }, "Hold to see the original")))),
          h("div", { class: "ph-side" }, el("grade", h("div", { class: "grade" })), el("notes", h("ul", { class: "ph-notes" })),
            fixed && h("fieldset", {}, h("legend", {}, "How should it fit?"), seg("whole", [[false, "Fill the spot"], [true, "Show the whole photo"]])),
            h("fieldset", {}, h("legend", {}, "Straighten"), sl("Tilt", "tilt", -12, 12, .5, (v) => `${v}°`), h("div", { class: "row" }, h("button", { type: "button", class: "btn sm", onclick: () => { s.rot = (s.rot + 90) % 360; rebuild(true); draw(); } }, "Rotate"), h("button", { type: "button", class: "btn sm", onclick: () => { s.flip = !s.flip; s.cx = 1 - s.cx; rebuild(); draw(); } }, "Flip"))),
            h("fieldset", {}, h("legend", {}, "Light"), seg("auto", [[false, "As is"], [true, "Auto fix"]]), sl("Brightness", "bright", -40, 40, 1)),
            h("fieldset", {}, h("legend", {}, "Sharpness"), seg("sharp", [[0, "None"], [1, "Normal"], [2, "Extra"]])),
            phone && fixed && h("fieldset", {}, h("legend", {}, "On phones"), h("p", { class: "hint" }, "Phones show a narrower slice. Drag to keep the subject in view."), ph),
            h("label", { class: "fld", for: "ph-alt" }, h("span", {}, "Describe the photo"), h("small", {}, "Read aloud to blind visitors, and used by Google."), altIn))) ),
        h("footer", {}, el("other", h("button", { type: "button", class: "btn", hidden: true, onclick: () => file.click() }, "Choose a different photo")), h("span", { class: "grow" }), h("button", { type: "button", class: "btn", onclick: () => close(null) }, "Cancel"), el("save", h("button", { type: "button", class: "btn primary", disabled: true, onclick: save }, "Use this photo"))), file);
      document.body.append(dlg); dlg.showModal();
      dlg.addEventListener("dragover", (e) => { e.preventDefault(); dlg.classList.add("over"); }); dlg.addEventListener("dragleave", () => dlg.classList.remove("over"));
      dlg.addEventListener("drop", (e) => { e.preventDefault(); dlg.classList.remove("over"); const f = [...e.dataTransfer.files].find((x) => /^image\//.test(x.type) || /\.hei[cf]$/i.test(x.name)); if (f) load(f); });
      const close = (v) => { busy?.abort(); tok++; dlg.close(); dlg.remove(); done(v); };
      const ratio = () => R0 || (base ? base.width / base.height : 1.5);

      async function load(src) {
        const me = ++tok; busy?.abort(); let c; try { c = await open(src); } catch (e) { return window.WA.toast(e.message, "bad"); } if (me !== tok) return;
        alpha = hasAlpha(c); border = alpha || !fixed ? null : findBorder(c); if (border) c = cut(c, border);
        raw = c; before = null; Object.assign(s, { zoom: 1, rot: 0, tilt: 0, flip: false, whole: false, auto: false, bright: 0, sharp: 1, big: false, trimmed: !!border }); s.nat = c.width; s.name = src.name || String(src.url || src).split("/").pop();
        rebuild(true); s.crisp = crispness(c); q.pick.hidden = true; q.work.hidden = false; q.other.hidden = false; q.save.disabled = false; draw(); grow(me);
      }
      // too small for the spot? enlarge it right away so what you see is what you get
      async function grow(me) {
        const need = () => spot.w / (fixed ? Math.min(raw.width, raw.height * ratio()) : raw.width); if (need() <= 1.04 || alpha || !fixed) return;
        busy = new AbortController(); const sig = busy.signal, b = q.prog.querySelector("b"), p = q.prog.querySelector("progress"), start = raw; q.prog.hidden = false; q.save.disabled = true;
        try {
          for (let pass = 0; pass < 2 && need() > (pass ? 1.3 : 1.04) && raw.width * raw.height < 2.6e6; pass++) {
            b.textContent = pass ? "Adding a second round of detail…" : "This photo is small. Enlarging and cleaning it up…"; p.value = 0; await tick();
            const n = await enlarge(raw, (v) => (p.value = v), sig); if (me !== tok) return; before = start; raw = n; s.big = true; rebuild(); draw();
          }
        } catch (e) { if (me === tok && !sig.aborted) { s.plain = true; console.warn("enlarge", e); } }
        finally { if (me === tok) { q.prog.hidden = true; q.save.disabled = false; busy = null; draw(); } }
      }
      function rebuild(center) {
        const side = s.rot % 180 !== 0, a = s.tilt * Math.PI / 180, w = side ? raw.height : raw.width, hh = side ? raw.width : raw.height;
        base = turn(raw, w, hh, a); if (center) [s.cx, s.cy] = fixed ? subject(base, ratio()) : [.5, .5], [s.px, s.py] = [.5, .5];
      }
      function turn(src, w, hh, a) { if (!s.rot && !s.flip && !a) return src; const c = C(w, hh), x = ctx(c), k = 1 + Math.abs(Math.sin(a)) * (Math.max(w, hh) / Math.min(w, hh)); x.translate(w / 2, hh / 2); x.rotate(a); x.scale((s.flip ? -1 : 1) * k, k); x.rotate(s.rot * Math.PI / 180); x.drawImage(src, -src.width / 2, -src.height / 2); return c; }
      const box = (c = base) => { const r = ratio(), w = Math.min(c.width, c.height * r) / s.zoom, hh = w / r; s.cx = Math.min(1 - w / 2 / c.width, Math.max(w / 2 / c.width, s.cx)); s.cy = Math.min(1 - hh / 2 / c.height, Math.max(hh / 2 / c.height, s.cy)); return [s.cx * c.width - w / 2, s.cy * c.height - hh / 2, w, hh]; };
      function paint(W, H, c = base) {
        const o = C(W, H), x = ctx(o);
        if (s.whole && fixed) { const k = Math.max(W / c.width, H / c.height) * 1.15; const t = resize(c, 48, 48 * c.height / c.width); x.filter = "blur(18px)"; x.drawImage(t, (W - c.width * k) / 2, (H - c.height * k) / 2, c.width * k, c.height * k); x.filter = "none"; x.fillStyle = "rgba(13,14,16,.18)"; x.fillRect(0, 0, W, H); const f = Math.min(W / c.width, H / c.height), r = resize(c, c.width * f, c.height * f); x.drawImage(r, (W - r.width) / 2, (H - r.height) / 2); }
        else { const [l, t, w, hh] = box(c); if (w > W * 2) { const n = C(w, hh); ctx(n).drawImage(c, l, t, w, hh, 0, 0, n.width, n.height); x.drawImage(resize(n, W, H), 0, 0); } else x.drawImage(c, l, t, w, hh, 0, 0, W, H); }
        return o;
      }
      const finish = (o) => sharpen(tone(o, s.bright, s.auto), [0, s.big ? .35 : .45, .95][s.sharp]);
      let raf; function draw() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
        if (!base) return; const r = ratio(), W = Math.min(900, Math.round(560 * r), spot.w), H = Math.round(W / r); stage.width = W; stage.height = H; ctx(stage).drawImage(finish(paint(W, H)), 0, 0);
        if (phone && fixed) { const pr = phone.ratio, pw = Math.min(170, Math.round(230 * pr)); ph.width = pw * 2; ph.height = Math.round(pw / pr) * 2; ph.style.width = pw + "px"; const c = pr < r ? [H * pr, H] : [W, W / pr]; ctx(ph).drawImage(stage, (W - c[0]) * s.px, (H - c[1]) * s.py, c[0], c[1], 0, 0, ph.width, ph.height); }
        const cw = s.whole || !fixed ? s.nat : Math.min(s.nat, s.nat * box()[2] / base.width), g = grade(cw, spot.w, s.crisp);
        q.grade.className = `grade ${g.level}`; q.grade.replaceChildren(h("b", {}, g.label), h("span", {}, s.big && g.level !== "great" ? "Enlarged and sharpened to fit this spot. If it still looks soft, use a bigger original." : g.tip));
        q.notes.replaceChildren(...[`Your photo: ${raw.orig[0]} × ${raw.orig[1]}`, s.trimmed && "Removed the plain border around the photo", s.big && "Enlarged with AI to fit this spot", s.plain && "Enlarged the standard way (AI enlarging isn't available in this browser)"].filter(Boolean).map((t) => h("li", {}, t)));
        q.cmp.hidden = !before; q.zoomrow.hidden = s.whole || !fixed; for (const k in q) { q[k].set?.(); typeof q[k] === "function" && q[k](); }
      }); }
      function cmp(on) { if (!on) return draw(); if (!before) return; const W = stage.width, H = stage.height; ctx(stage).drawImage(paint(W, H, turn(before, s.rot % 180 ? before.height : before.width, s.rot % 180 ? before.width : before.height, s.tilt * Math.PI / 180)), 0, 0); }
      const drag = (cv, fn) => { let a; cv.addEventListener("pointerdown", (e) => { a = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); }); cv.addEventListener("pointermove", (e) => { if (!a) return; const k = cv.getBoundingClientRect(); fn((e.clientX - a[0]) / k.width, (e.clientY - a[1]) / k.height); a = [e.clientX, e.clientY]; draw(); }); cv.addEventListener("pointerup", () => (a = null)); };
      const pan = (dx, dy) => { if (!base || s.whole) return; const [, , w, hh] = box(); s.cx -= dx * w / base.width; s.cy -= dy * hh / base.height; };
      drag(stage, pan); drag(ph, (dx, dy) => { const r = ratio(), pr = phone.ratio; if (pr < r) s.px = Math.min(1, Math.max(0, s.px - dx * pr / Math.max(.05, r - pr))); else s.py = Math.min(1, Math.max(0, s.py - dy * r / Math.max(.05, pr - r))); });
      stage.addEventListener("wheel", (e) => { e.preventDefault(); if (s.whole || !fixed) return; s.zoom = Math.min(4, Math.max(1, s.zoom * (e.deltaY < 0 ? 1.06 : .94))); draw(); }, { passive: false });
      stage.addEventListener("keydown", (e) => { const m = { ArrowLeft: [.03, 0], ArrowRight: [-.03, 0], ArrowUp: [0, .03], ArrowDown: [0, -.03] }[e.key]; if (m) { e.preventDefault(); pan(...m); draw(); } });
      async function save() {
        q.save.disabled = true; q.save.textContent = "Saving…"; await tick(); const r = ratio();
        let W = spot.w, H = Math.round(W / r); if (!fixed) { W = Math.min(spot.w, base.width); H = Math.round(W / r); }
        const full = finish(paint(W, H)), sw = Math.min(W, spot.hero ? 1200 : 800), small = resize(full, sw, sw / r);
        const a = alpha && !s.whole, main = await encode(full, a, spot.hero ? 75e4 : 45e4), sm = await encode(small, a, 22e4);
        const nm = (altIn.value.trim() || s.name || "photo").toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 44).replace(/-+$/, "") || "photo";
        const id = [...new Uint8Array(await crypto.subtle.digest("SHA-256", await main.arrayBuffer()))].slice(0, 4).map((b) => b.toString(16).padStart(2, "0")).join(""), ext = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" }[main.type];
        close({ main, small: sm, path: `img/uploads/${nm}-${id}.${ext}`, smallPath: `img/uploads/${nm}-${id}-sm.${ext}`, w: W, h: H, sw, alt: altIn.value.trim(), pos: phone && fixed && (s.px !== .5 || s.py !== .5) ? [s.px, s.py].map((v) => Math.round(v * 100)) : null });
      }
      if (source) load(source);
    });
  }
  window.WPhoto = { edit, open, crispness, grade, findBorder };
})();
