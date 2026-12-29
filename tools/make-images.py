"""Makes the phone, tablet and laptop sizes of every site photo (img/w/) and points each page at them.
Run after adding photos by hand:  python3 tools/make-images.py   (needs Pillow and Playwright)
It measures how big each photo really appears, so phones never download a desktop-size file."""
import re, glob, os, asyncio, hashlib, subprocess, sys, time
from PIL import Image, ImageOps
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
PAGES = [p for p in sorted(glob.glob("**/*.html", recursive=True)) if not p.startswith("admin/")]
SKIP = re.compile(r"^(https?:|data:)|img/(brand|partners|uploads|w)/|\.svg")
IMG = re.compile(r"<img\b[^>]*>")
att = lambda t, k: (re.search(rf'\s{k}="([^"]*)"', t) or [None, None])[1]
norm = lambda p, u: os.path.normpath(os.path.join(os.path.dirname(p), u)).replace("\\", "/")
made = {}
def ladder(src):
    if src in made: return made[src]
    im = ImageOps.exif_transpose(Image.open(src)); clear = "A" in im.convert("RGBA" if im.mode in ("P", "LA", "RGBA") else im.mode).mode and im.convert("RGBA").getextrema()[3][0] < 255; im = im.convert("RGBA" if clear else "RGB"); w0, h0 = im.size
    tag = hashlib.sha1(open(src, "rb").read()).hexdigest()[:6]; base = os.path.splitext(src[4:])[0].replace("/", "-"); out = []
    for w in [w for w in (480, 800, 1200, 1600, 2000) if w < w0 * .92] + [min(w0, 2400)]:
        f = f"img/w/{base}-{tag}-{w}.webp"
        if not os.path.exists(f): im.resize((w, round(h0 * w / w0)), Image.LANCZOS).save(f, quality=84 if clear else 72 if w <= 800 else 68, method=6)
        out.append((f, w))
    made[src] = (w0, h0, out, clear); return made[src]
async def measure(port):
    from playwright.async_api import async_playwright
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for vw, vh in ((390, 844), (820, 1100), (1440, 900)):
            c = await b.new_context(viewport={"width": vw, "height": vh}, java_script_enabled=True, reduced_motion="reduce")
            await c.route("**/*", lambda r: r.abort() if r.request.resource_type in ("media",) or "localhost" not in r.request.url else r.continue_())
            for pg in PAGES:
                g = await c.new_page(); await g.goto(f"http://localhost:{port}/{pg}", wait_until="domcontentloaded"); await g.wait_for_timeout(120)
                res[pg, vw] = await g.evaluate("[...document.querySelectorAll('img')].filter(i=>i.getAttribute('src')&&!i.closest('dialog')).map(i=>[i.getAttribute('src'),i.offsetWidth,i.offsetHeight,getComputedStyle(i).objectFit])"); await g.close()
            await c.close()
        await b.close()
    return res
def main(port):
    os.makedirs("img/w", exist_ok=True); M = asyncio.run(measure(port)); used = set()
    for pg in PAGES:
        s = open(pg).read(); look = {vw: {} for vw in (390, 820, 1440)}
        for vw in look:
            for src, w, h, fit in M[pg, vw]: look[vw].setdefault(src, []).append((w, h, fit))
        def fix(m):
            t = m[0]; u = att(t, "src")
            if not u or SKIP.search(u) or not os.path.exists(norm(pg, u)): return t
            w0, h0, L, clear = ladder(norm(pg, u)); rel = "../" * pg.count("/"); need = {}
            for vw in look:
                q = look[vw].get(u) or []; w, h, fit = q.pop(0) if q else (0, 0, "cover"); need[vw] = max(w, h * w0 / h0) if fit == "cover" and h else w
            v = lambda vw, cap: (f"{max(1, round(min(need[vw], vw * cap) / vw * 100))}vw") if need[vw] else {390: "70vw", 820: "60vw", 1440: "50vw"}[vw]
            # phones have very dense screens; two pixels per point is as sharp as the eye can see
            ph = min(need[390] or 390, 568) * (1 if clear else .7); sizes = f"(max-width: 600px) {round(ph / 3.9)}vw, (max-width: 1000px) {v(820, 1.5)}, {v(1440, 1.25)}"
            for k in ("srcset", "sizes"): t = re.sub(rf'\s{k}="[^"]*"', "", t)
            used.update(f for f, _ in L)
            if 'fetchpriority="high"' in t: t = t.replace('decoding="async"', 'decoding="sync"')
            return t.replace("<img", f'<img', 1).replace(f' src="{u}"', f' src="{u}" srcset="{", ".join(f"{rel}{f} {w}w" for f, w in L)}" sizes="{sizes}"', 1)
        n = IMG.sub(fix, s)
        # the first photo on the page starts loading before anything else
        hero = next((t for t in IMG.findall(n) if 'fetchpriority="high"' in t and att(t, "srcset")), None)
        if hero:
            n = re.sub(r'\s*<link rel="preload" as="image"[^>]*>', "", n); n = n.replace("</title>", f'</title>\n  <link rel="preload" as="image" href="{att(hero, "src")}" imagesrcset="{att(hero, "srcset")}" imagesizes="{att(hero, "sizes")}" fetchpriority="high" />', 1)
        if n != s: open(pg, "w").write(n)
    for f in glob.glob("img/w/*"):
        if f not in used: os.remove(f)
    print(len(made), "photos,", len(used), "sizes,", sum(os.path.getsize(f) for f in used) // 1048576, "MB")
if __name__ == "__main__":
    P = subprocess.Popen(["node", "tools/dev-server.mjs"], env={**os.environ, "PORT": "5199", "ADMIN_LOCAL": "0"}, stdout=subprocess.DEVNULL); time.sleep(1.5)
    try: main(5199)
    finally: P.kill()
