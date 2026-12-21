"""Arma cada app: copia lo común, escribe manifest y service worker, y el índice.

Uso: python3 -I armar.py <carpeta_raiz_apps> [app]   (con app, arma solo esa)
Cada app tiene app.json: {"nombre", "corto", "descripcion", "orden", "para"}.
"""
import sys, os, json, shutil, hashlib, html

ROOT = sys.argv[1]
COMUN = os.path.join(ROOT, "_comun")
NO_SW = {"sw.js", "app.json"}


def apps():
    out = []
    for d in sorted(os.listdir(ROOT)):
        f = os.path.join(ROOT, d, "app.json")
        if os.path.isfile(f):
            meta = json.load(open(f, encoding="utf-8"))
            meta["id"] = d
            out.append(meta)
    return sorted(out, key=lambda m: m.get("orden", 99))


def archivos(carpeta):
    lista = []
    for base, _, fs in os.walk(carpeta):
        for f in fs:
            rel = os.path.relpath(os.path.join(base, f), carpeta).replace(os.sep, "/")
            if rel in NO_SW or rel.endswith((".txt", ".md")) or "icon-1024" in rel:
                continue
            lista.append(rel)
    return sorted(lista)


SW = """// Service worker de {id} (generado por armar.py). Guarda la app para usarla sin internet.
const CACHE = 'pirpinto-{id}-{ver}';
const ARCHIVOS = {lista};
self.addEventListener('install', e => {{
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
}});
self.addEventListener('activate', e => {{
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pirpinto-{id}-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
}});
self.addEventListener('fetch', e => {{
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, {{ ignoreSearch: true }}).then(r => r || fetch(e.request).catch(() => caches.match('./'))));
}});
"""


def armar_app(m):
    carpeta = os.path.join(ROOT, m["id"])
    destino = os.path.join(carpeta, "comun")
    if os.path.isdir(destino):
        shutil.rmtree(destino)
    shutil.copytree(COMUN, destino)
    if not m.get("qr"):
        shutil.rmtree(os.path.join(destino, "vendor"), ignore_errors=True)
    manifest = {
        "name": f"{m['nombre']} de pirpinto",
        "short_name": m.get("corto", m["nombre"]),
        "description": m["descripcion"],
        "lang": "es-AR",
        "start_url": "./",
        "scope": "./",
        "display": "standalone",
        "background_color": "#F4F8FC",
        "theme_color": "#0B1F3A",
        "icons": [
            {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
        ],
    }
    json.dump(manifest, open(os.path.join(carpeta, "manifest.webmanifest"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    lista = ["./"] + archivos(carpeta)
    h = hashlib.sha1()
    for rel in lista[1:]:
        h.update(rel.encode())
        h.update(open(os.path.join(carpeta, rel), "rb").read())
    ver = h.hexdigest()[:10]
    open(os.path.join(carpeta, "sw.js"), "w").write(SW.format(id=m["id"], ver=ver, lista=json.dumps(lista)))
    return ver


INDICE = """<!DOCTYPE html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>pirpinto: apps simples para tu negocio</title>
<meta name="description" content="La Libreta para ordenar tu emprendimiento y siete herramientas gratis para emprendedores y comercios: funcionan en el celular, sin registro.">
<meta name="theme-color" content="#0B1F3A">
<link rel="icon" href="icons/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<link rel="stylesheet" href="comun/pirpinto.css">
<style>
.portada{{background:var(--noche);color:#fff;padding:36px 16px 40px}}
.portada-in{{max-width:760px;margin:0 auto}}
.portada img{{height:40px;width:auto;margin-bottom:26px}}
.portada h1{{font-size:clamp(1.8rem,6vw,2.6rem);margin-bottom:.35em}}
.portada p{{color:var(--cel-2);font-size:1.05rem;max-width:34em;margin:0}}
.grilla{{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px}}
.app{{display:flex;gap:14px;align-items:flex-start;background:var(--panel);border:1px solid var(--linea);border-radius:14px;padding:16px;color:var(--ink);text-decoration:none;box-shadow:var(--sombra)}}
.app:hover{{border-color:var(--celeste)}}
.app:focus-visible{{outline:3px solid var(--sol);outline-offset:2px}}
.app img{{width:56px;height:56px;border-radius:12px;flex:none}}
.app strong{{font:700 1.15rem var(--mono);letter-spacing:-.04em;display:block}}
.app strong b{{color:var(--sol)}}
.app span{{display:block;color:var(--suave);font-size:.92rem;margin-top:4px}}
.app em{{display:block;font-style:normal;font-size:.82rem;color:var(--acento);font-weight:600;margin-top:8px}}
.seccion{{margin:6px 0 14px}}
.seccion h2{{font-size:1.3rem;margin:0 0 4px}}
.seccion p{{color:var(--suave);margin:0}}
.libreta{{margin-bottom:30px}}
.libreta .app{{border-color:var(--celeste);padding:20px}}
.libreta .app img{{width:72px;height:72px;border-radius:16px}}
.libreta .app strong{{font-size:1.35rem}}
.libreta .app em{{font-size:.95rem}}
</style>
</head>
<body>
<header class="portada"><div class="portada-in">
<img src="comun/pirpinto-logo-blanco.svg" alt="pirpinto" width="200" height="40">
<h1>Apps simples para tu negocio</h1>
<p>Hechas en Argentina para emprendedores y comercios. Simple de usar. Tu negocio, ordenado.</p>
</div></header>
<main>
<section class="libreta" aria-labelledby="t-libreta">
<div class="seccion"><h2 id="t-libreta">Para ordenar tu emprendimiento</h2></div>
<a class="app" href="https://libreta.pirpinto.com/presentacion"><img src="icons/libreta.svg" alt="" width="72" height="72">
<div><strong>libreta<b>_</b></strong><span>Anotá ventas, cobros y pedidos desde el celular, con tu catálogo online y avisos de cada pedido.</span><em>Probala 30 días gratis</em></div></a>
</section>
<div class="seccion"><h2>Herramientas gratis</h2><p>Gratis para ayudar a los que empiezan y necesitan un empujón. Funcionan sin registro y tus datos quedan en tu teléfono.</p></div>
<div class="grilla">
{tarjetas}
</div>
</main>
<footer class="pie"><div class="pie-in"><img src="comun/pirpinto-logo-blanco.svg" alt="pirpinto" width="130" height="26"><p>Hecho en Argentina · <a href="https://www.instagram.com/pirpinto_ig/" target="_blank" rel="noopener">@pirpinto_ig</a></p></div></footer>
</body>
</html>
"""


def indice(lista):
    t = []
    for m in lista:
        t.append(f'<a class="app" href="{m["id"]}/"><img src="{m["id"]}/icons/icon-192.png" alt="" width="56" height="56">'
                 f'<div><strong>{html.escape(m["id"])}<b>_</b></strong><span>{html.escape(m["descripcion"])}</span>'
                 f'<em>{html.escape(m.get("para", ""))}</em></div></a>')
    open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8").write(INDICE.format(tarjetas="\n".join(t)))


if __name__ == "__main__":
    lista = apps()
    if len(sys.argv) > 2:
        for m in lista:
            if m["id"] == sys.argv[2]:
                print(m["id"], armar_app(m))
        sys.exit(0)
    raiz_comun = os.path.join(ROOT, "comun")
    if os.path.isdir(raiz_comun):
        shutil.rmtree(raiz_comun)
    shutil.copytree(COMUN, raiz_comun, ignore=shutil.ignore_patterns("vendor"))
    open(os.path.join(ROOT, ".nojekyll"), "w").close()
    for m in lista:
        print(m["id"], armar_app(m))
    indice(lista)
