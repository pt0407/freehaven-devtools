"""The search page for the model catalogue, served only to this computer.

    python3 -I tools/assets/catalogue.py browse
"""
from __future__ import annotations

import http.server
import json
import secrets
import threading
import urllib.parse

PAGE = """<!doctype html><meta charset="utf-8"><title>Model library</title>
<style>
body{font:14px system-ui,sans-serif;margin:0;background:#16181c;color:#e8e8e8}
header{position:sticky;top:0;background:#1f2228;padding:12px 16px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
input,select,button{font:inherit;background:#2b2f37;color:inherit;border:1px solid #454b57;border-radius:6px;padding:6px 10px}
button{cursor:pointer}button:disabled{opacity:.55;cursor:default}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;padding:16px}
article{background:#1f2228;border-radius:8px;overflow:hidden;display:flex;flex-direction:column}
article img,article .none{width:100%;aspect-ratio:16/9;object-fit:cover;background:#2b2f37}
article div{padding:8px 10px;display:flex;flex-direction:column;gap:4px}
a{color:#8fc1ff}small{color:#a8adb8}footer{padding:0 16px 24px}
</style>
<header>
<input id="q" placeholder="fire hydrant" size="28" autofocus>
<select id="shelf"><option value="">every shelf</option></select>
<label><input type="checkbox" id="cc0"> no credit needed (CC0)</label>
<small id="count"></small>
</header>
<main id="grid"></main>
<footer><button id="more">More</button>
<p><small>Listings from Objaverse (Allen AI). Licences are the uploader's claim: open the page before using a model.</small></p></footer>
<script>
const TOKEN = "__TOKEN__";
const el = id => document.getElementById(id);
let skip = 0, turn = 0;
function make(tag, text, parent) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (parent) parent.appendChild(node);
  return node;
}
function card(m) {
  const box = make("article", "", el("grid"));
  if (m.thumb.startsWith("https://media.sketchfab.com/")) {
    const img = make("img", "", box);
    img.loading = "lazy"; img.referrerPolicy = "no-referrer"; img.alt = "";
    img.onerror = () => { const gap = make("div", "picture gone"); gap.className = "none"; img.replaceWith(gap); };
    img.src = m.thumb;
  } else make("div", "no picture", box).className = "none";
  const text = make("div", "", box);
  make("strong", m.name, text);
  make("small", "by " + m.author + " · " + (m.licence === "CC0-1.0" ? "CC0" : "CC BY"), text);
  make("small", m.faces.toLocaleString() + " triangles", text);
  if (m.page.startsWith("https://sketchfab.com/")) {
    const link = make("a", "view in 3D", text);
    link.href = m.page; link.target = "_blank"; link.rel = "noreferrer";
  }
  const button = make("button", m.here ? "Downloaded" : "Download (under " + Math.ceil(m.bytes / 1e6) + " MB)", text);
  button.disabled = m.here;
  button.onclick = async () => {
    button.disabled = true; button.textContent = "Downloading…";
    const reply = await fetch("/api/get", {method: "POST", headers: {"X-Token": TOKEN}, body: m.uid});
    const result = await reply.json();
    button.textContent = result.ok ? "Downloaded" : result.why;
    button.disabled = result.ok;
  };
}
async function load(fresh) {
  const mine = ++turn;
  if (fresh) skip = 0;
  const query = new URLSearchParams({q: el("q").value, shelf: el("shelf").value, cc0: el("cc0").checked ? 1 : "", skip});
  const data = await (await fetch("/api/search?" + query)).json();
  if (mine !== turn) return;
  if (fresh) el("grid").textContent = "";
  data.models.forEach(card);
  skip += data.models.length;
  el("more").hidden = data.models.length < 48;
  el("count").textContent = data.total.toLocaleString() + " models in the library";
  if (el("shelf").options.length === 1)
    data.shelves.forEach(s => { const o = make("option", s[0] + " (" + s[1].toLocaleString() + ")", el("shelf")); o.value = s[0]; });
}
let wait;
el("q").oninput = () => { clearTimeout(wait); wait = setTimeout(() => load(true), 250); };
el("shelf").onchange = el("cc0").onchange = () => load(true);
el("more").onclick = () => load(false);
load(true);
</script>
"""


def serve(catalogue, port: int) -> None:
    base = catalogue.existing()
    token = secrets.token_urlsafe(24)
    lock = threading.Lock()
    total = base.execute("select count(*) from models").fetchone()[0]
    shelves = [list(r) for r in base.execute("select shelf, count(*) from models group by shelf order by shelf")]
    ours = {f"127.0.0.1:{port}", f"localhost:{port}"}

    class Handler(http.server.BaseHTTPRequestHandler):
        def reply(self, status: int, kind: str, body: bytes) -> None:
            self.send_response(status)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(body)

        def send(self, value: dict, status: int = 200) -> None:
            self.reply(status, "application/json", json.dumps(value).encode())

        def do_GET(self) -> None:
            if self.headers.get("Host") not in ours:       # a web page elsewhere cannot reach in
                return self.send({"why": "wrong host"}, 403)
            parts = urllib.parse.urlparse(self.path)
            if parts.path == "/":
                return self.reply(200, "text/html; charset=utf-8", PAGE.replace("__TOKEN__", token).encode())
            if parts.path != "/api/search":
                return self.send({"why": "not found"}, 404)
            asked = dict(urllib.parse.parse_qsl(parts.query))
            skip = asked.get("skip", "0")
            with lock:
                rows = catalogue.search(base, asked.get("q", "")[:200], asked.get("shelf", ""), "",
                                        bool(asked.get("cc0")), 0, 48, int(skip) if skip.isdigit() else 0)
            models = [dict(r, here=(catalogue.folder_for(r["uid"]) / "asset.json").exists()) for r in rows]
            self.send({"total": total, "shelves": shelves, "models": models})

        def do_POST(self) -> None:
            if self.headers.get("Host") not in ours or self.headers.get("X-Token") != token or self.path != "/api/get":
                return self.send({"ok": False, "why": "refused"}, 403)
            length = self.headers.get("Content-Length", "")
            if not length.isdigit() or int(length) > 64:
                return self.send({"ok": False, "why": "bad request"}, 400)
            uid = self.rfile.read(int(length)).decode("ascii", "replace")
            with lock:
                row = base.execute("select * from models where uid = ?", (uid,)).fetchone()
            if not row:
                return self.send({"ok": False, "why": "unknown model"}, 404)
            try:
                done = catalogue.download([row])
            except (OSError, ValueError) as error:
                return self.send({"ok": False, "why": f"failed: {error}"[:80]})
            ok = bool(done["saved"] or done["already here"])
            self.send({"ok": ok, "why": "" if ok else next(iter(+done), "failed")})

        def log_message(self, *_args) -> None:
            pass

    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"model library on http://localhost:{port}  (Ctrl+C to stop)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
