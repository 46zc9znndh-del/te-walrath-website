// Where the admin reads and writes the site's files.
// GitHub in production (every publish is one commit, so every version is kept); plain files for local testing.
const crypto = require("crypto");
const gitSha = (buf) => crypto.createHash("sha1").update(`blob ${buf.length}\0`).update(buf).digest("hex");
class Conflict extends Error { constructor(paths) { super("changed"); this.paths = paths; } }

function github(env) {
  const repo = env.GITHUB_REPO, branch = env.GITHUB_BRANCH;
  const call = async (path, opt = {}) => {
    const r = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      ...opt, headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "walrath-admin", ...(opt.body ? { "content-type": "application/json" } : {}) },
      body: opt.body ? JSON.stringify(opt.body) : undefined,
    });
    if (!r.ok) { const e = new Error(`GitHub ${r.status}`); e.status = r.status; throw e; }
    return r.json();
  };
  const head = async () => {
    const ref = await call(`/git/ref/heads/${branch}`);
    const commit = await call(`/git/commits/${ref.object.sha}`);
    return { commit: ref.object.sha, tree: commit.tree.sha };
  };
  const tree = async () => {
    const h = await head();
    const t = await call(`/git/trees/${h.tree}?recursive=1`);
    return { ...h, files: t.tree.filter((x) => x.type === "blob").map((x) => ({ path: x.path, sha: x.sha, size: x.size })) };
  };
  const enc = (p) => p.split("/").map(encodeURIComponent).join("/");
  return {
    list: async () => (await tree()).files,
    read: async (path, ref) => {
      const f = await call(`/contents/${enc(path)}?ref=${encodeURIComponent(ref || branch)}`);
      const b = f.content ? f : await call(`/git/blobs/${f.sha}`);
      return { sha: f.sha, buf: Buffer.from(b.content, "base64") };
    },
    // many pages in one request, so site-wide changes don't wait on 90 separate downloads
    readMany: async (paths) => {
      const [owner, name] = repo.split("/"), out = {};
      for (let i = 0; i < paths.length; i += 30) {
        const part = paths.slice(i, i + 30), vars = Object.fromEntries(part.map((p, n) => [`p${n}`, `${branch}:${p}`]));
        const r = await fetch("https://api.github.com/graphql", { method: "POST", headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, "content-type": "application/json", "user-agent": "walrath-admin" }, body: JSON.stringify({ query: `query($o:String!,$r:String!,${part.map((_, n) => `$p${n}:String!`).join(",")}){repository(owner:$o,name:$r){${part.map((_, n) => `f${n}:object(expression:$p${n}){...on Blob{oid text isTruncated}}`).join(" ")}}}`, variables: { o: owner, r: name, ...vars } }) }).then((x) => (x.ok ? x.json() : {})).catch(() => ({}));
        part.forEach((p, n) => { const f = r.data?.repository?.[`f${n}`]; if (f && f.text != null && !f.isTruncated) out[p] = { sha: f.oid, content: f.text }; });
      }
      return out;
    },
    blob: async (buf) => (await call("/git/blobs", { method: "POST", body: { content: buf.toString("base64"), encoding: "base64" } })).sha,
    publish: async (files, message, user) => {
      const t = await tree(), now = new Map(t.files.map((f) => [f.path, f.sha]));
      const bad = files.filter((f) => (now.get(f.path) || null) !== (f.baseSha || null)).map((f) => f.path);
      if (bad.length) throw new Conflict(bad);
      const entries = files.map((f) => ({ path: f.path, mode: "100644", type: "blob", ...(f.remove ? { sha: null } : f.blob ? { sha: f.blob } : { content: f.content }) }));
      const nt = await call("/git/trees", { method: "POST", body: { base_tree: t.tree, tree: entries } });
      const c = await call("/git/commits", { method: "POST", body: { message: `[admin] ${message}\n\nPublished by ${user.name} <${user.email}>`, tree: nt.sha, parents: [t.commit] } });
      try { await call(`/git/refs/heads/${branch}`, { method: "PATCH", body: { sha: c.sha, force: false } }); }
      catch (e) { if (e.status === 422) throw new Conflict(files.map((f) => f.path)); throw e; }
      return { id: c.sha };
    },
    history: async (path) => (await call(`/commits?sha=${encodeURIComponent(branch)}&per_page=40${path ? `&path=${enc(path)}` : ""}`)).map((c) => ({ id: c.sha, when: c.commit.author.date, message: c.commit.message })),
  };
}

function local(root) {
  const fs = require("fs"), P = require("path"), dir = P.join(root, ".admin-local"), blobs = new Map();
  const walk = (d, out = []) => { for (const e of fs.readdirSync(P.join(root, d), { withFileTypes: true })) { if (/^(\.|node_modules)/.test(e.name)) continue; const p = d ? `${d}/${e.name}` : e.name; e.isDirectory() ? walk(p, out) : out.push(p); } return out; };
  const get = (p) => { try { return fs.readFileSync(P.join(root, p)); } catch { return null; } };
  const log = () => { try { return JSON.parse(fs.readFileSync(P.join(dir, "log.json"))); } catch { return []; } };
  return {
    list: async () => walk("").map((path) => { const b = get(path); return { path, sha: gitSha(b), size: b.length }; }),
    read: async (path, ref) => {
      if (ref) { const b = fs.readFileSync(P.join(dir, ref.replace(/\W/g, ""), path)); return { sha: gitSha(b), buf: b }; }
      const b = get(path); if (!b) { const e = new Error("missing"); e.status = 404; throw e; } return { sha: gitSha(b), buf: b };
    },
    readMany: async (paths) => Object.fromEntries(paths.map((p) => [p, get(p)]).filter(([, b]) => b).map(([p, b]) => [p, { sha: gitSha(b), content: b.toString("utf8") }])),
    blob: async (buf) => { const s = gitSha(buf); blobs.set(s, buf); return s; },
    publish: async (files, message, user) => {
      const bad = files.filter((f) => { const b = get(f.path); return (b ? gitSha(b) : null) !== (f.baseSha || null); }).map((f) => f.path);
      if (bad.length) throw new Conflict(bad);
      const put = (base, p, b) => { const t = P.join(base, p); fs.mkdirSync(P.dirname(t), { recursive: true }); fs.writeFileSync(t, b); };
      const L = log();
      if (!L.length) { const id = "original"; for (const p of walk("").filter((x) => /\.html$|^data\//.test(x))) put(P.join(dir, id), p, get(p)); L.push({ id, when: new Date().toISOString(), message: "Original site", paths: null }); }
      const id = `v${Date.now()}`;
      for (const f of files) { if (f.remove) { fs.unlinkSync(P.join(root, f.path)); continue; } const b = f.blob ? blobs.get(f.blob) : Buffer.from(f.content); if (!b) throw new Error("missing upload"); put(root, f.path, b); put(P.join(dir, id), f.path, b); }
      L.unshift({ id, when: new Date().toISOString(), message: `[admin] ${message}\n\nPublished by ${user.name} <${user.email}>`, paths: files.map((f) => f.path) });
      fs.writeFileSync(P.join(dir, "log.json"), JSON.stringify(L)); return { id };
    },
    history: async (path) => log().filter((x) => !path || !x.paths || x.paths.includes(path)),
  };
}
module.exports = { github, local, Conflict };
