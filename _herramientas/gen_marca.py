"""Genera isotipo, logo de Pirpinto e íconos de cada app (SVG + PNG).

Uso: python3 -I gen_marca.py <carpeta_raiz_apps>
"""
import sys, os, json
from PIL import Image, ImageDraw
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = sys.argv[1]
COMUN = os.path.join(ROOT, "_comun")
FUENTE = "/mnt/skills/examples/canvas-design/canvas-fonts/JetBrainsMono-Bold.ttf"

NOCHE = "#0B1F3A"
SOL = "#F6B40E"
OSC = {"a": "#D6E7F7", "b": "#A9CCEE", "c": "#74ACDF", "d": "#4A86BF", "y": SOL}
CLA = {"a": "#2F6CA6", "b": "#4A86BF", "c": "#74ACDF", "d": "#0B1F3A", "y": SOL}

MARIPOSA = [
    "...A.A...",
    "WWW.B.WWW",
    "WWWWBWWWW",
    ".WWWBWWW.",
    "..LLBLL..",
    "..LLBLL..",
    "...L.L...",
]
FILA_OSC = ["#D6E7F7", "#D6E7F7", "#A9CCEE", "#74ACDF", "#74ACDF", "#4A86BF", "#4A86BF"]
FILA_CLA = ["#74ACDF", "#74ACDF", "#4A86BF", "#2F6CA6", "#2F6CA6", "#0B1F3A", "#0B1F3A"]

# Pictogramas de cada app, misma grilla de ladrillos que la mariposa.
APPS = {
    "comisiones": [
        "aa....y",
        "aa...y.",
        "....y..",
        "...y...",
        "..y....",
        ".y...cc",
        "y....cc",
    ],
    "tarjeta": [
        "aaa.aaa",
        "a.a.a.a",
        "aaa.aaa",
        "...c.c.",
        "aaa.cy.",
        "a.a..cc",
        "aaa.c.c",
    ],
    "precios": [
        "..y..",
        ".aaaa",
        "a.y..",
        ".aaa.",
        "..y.a",
        "aaaa.",
        "..y..",
    ],
    "vencimientos": [
        ".y...y.",
        "ccccccc",
        "a.....a",
        "a.b.b.a",
        "a.....a",
        "a.b.y.a",
        "aaaaaaa",
    ],
    "caja": [
        ".aaaa..",
        ".a..a..",
        ".aaaa..",
        "bbbbbbb",
        "b.a.a.b",
        "bbbbbbb",
        "ddyyddd",
    ],
    "presupuestos": [
        "aaaaa..",
        "aaaaaa.",
        "accccaa",
        "aaaaaaa",
        "acccaaa",
        "aaaayya",
        "aaaaaaa",
    ],
    "recetas": [
        "...y...",
        ".aaaaa.",
        "aaaaaaa",
        ".aaaaa.",
        ".cdcdc.",
        ".cdcdc.",
        "..ccc..",
    ],
}

PASO, CELDA, RX = 5.0, 4.2, 1.0


def celdas(grilla, color_de):
    out = []
    for f, fila in enumerate(grilla):
        for c, ch in enumerate(fila):
            col = color_de(f, c, ch)
            if col:
                out.append((c * PASO, f * PASO, col))
    ancho = len(grilla[0]) * PASO - (PASO - CELDA)
    alto = len(grilla) * PASO - (PASO - CELDA)
    return out, ancho, alto


def color_mariposa(fondo_oscuro):
    filas = FILA_OSC if fondo_oscuro else FILA_CLA
    antena = "#D6E7F7" if fondo_oscuro else "#4A86BF"

    def f(fi, c, ch):
        if ch == ".":
            return None
        if ch == "B":
            return SOL
        if ch == "A":
            return antena
        return filas[fi]
    return f


def color_app(paleta):
    return lambda f, c, ch: None if ch == "." else paleta[ch]


def rects_svg(cs, dx, dy, k):
    return "".join(
        f'<rect x="{dx + x*k:.2f}" y="{dy + y*k:.2f}" width="{CELDA*k:.2f}" height="{CELDA*k:.2f}" rx="{RX*k:.2f}" fill="{col}"/>'
        for x, y, col in cs
    )


def glifo_svg(cs, w, h, titulo):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {h:.1f}" width="{w*4:.0f}" height="{h*4:.0f}" role="img" aria-label="{titulo}">'
            f'<title>{titulo}</title>{rects_svg(cs, 0, 0, 1)}</svg>')


def icono_svg(cs, w, h, titulo, frac=0.62, redondo=False):
    lado = 48.0
    k = lado * frac / max(w, h)
    dx, dy = (lado - w * k) / 2, (lado - h * k) / 2
    fondo = f'<rect width="48" height="48" rx="{10 if redondo else 0}" fill="{NOCHE}"/>'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="192" height="192" role="img" aria-label="{titulo}">'
            f'<title>{titulo}</title>{fondo}{rects_svg(cs, dx, dy, k)}</svg>')


def icono_png(cs, w, h, px, ruta, frac=0.62, redondo=False):
    esc = 4
    S = px * esc
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if redondo:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=S * 10 / 48, fill=NOCHE)
    else:
        d.rectangle([0, 0, S, S], fill=NOCHE)
    k = S * frac / max(w, h)
    dx, dy = (S - w * k) / 2, (S - h * k) / 2
    for x, y, col in cs:
        x0, y0 = dx + x * k, dy + y * k
        d.rounded_rectangle([x0, y0, x0 + CELDA * k, y0 + CELDA * k], radius=RX * k, fill=col)
    img.resize((px, px), Image.LANCZOS).save(ruta)


def palabra_en_curvas(texto, tam=62.0, espaciado=-3.0):
    """Devuelve (path_d, ancho, alto_cap, ascent) del texto en JetBrains Mono Bold."""
    f = TTFont(FUENTE)
    gs = f.getGlyphSet()
    cmap = f.getBestCmap()
    upm = f["head"].unitsPerEm
    esc = tam / upm
    asc = f["hhea"].ascent * esc
    x = 0.0
    partes = []
    for ch in texto:
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        tp = TransformPen(pen, (esc, 0, 0, -esc, x, asc))
        gs[g].draw(tp)
        partes.append(pen.getCommands())
        x += gs[g].width * esc + espaciado
    ancho = x - espaciado
    return " ".join(partes), ancho, asc, f["OS/2"].sCapHeight * esc


def logos():
    d, ancho, asc, cap = palabra_en_curvas("pirpinto")
    base = asc  # línea de base
    char_w = TTFont(FUENTE)["hmtx"]["a"][0] * 62 / TTFont(FUENTE)["head"].unitsPerEm
    cur_x = ancho + 6
    cur_w = char_w * 0.82
    cur_h = 8
    total_w = cur_x + cur_w
    desc = 18
    alto = asc + desc
    for nombre, color in (("pirpinto-palabra-blanca", "#FFFFFF"), ("pirpinto-palabra-noche", NOCHE)):
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total_w:.1f} {alto:.1f}" width="{total_w*2:.0f}" height="{alto*2:.0f}" role="img" aria-label="pirpinto">'
               f'<title>pirpinto</title><path d="{d}" fill="{color}"/>'
               f'<rect x="{cur_x:.1f}" y="{base - cur_h:.1f}" width="{cur_w:.1f}" height="{cur_h}" fill="{SOL}"/></svg>')
        open(os.path.join(COMUN, nombre + ".svg"), "w").write(svg)
    # Horizontal: mariposa + palabra
    for nombre, osc, color in (("pirpinto-logo-blanco", True, "#FFFFFF"), ("pirpinto-logo-noche", False, NOCHE)):
        cs, w, h = celdas(MARIPOSA, color_mariposa(osc))
        k = alto / h * 0.95
        mw = w * k
        gap = 22
        W = mw + gap + total_w
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.1f} {alto:.1f}" width="{W*2:.0f}" height="{alto*2:.0f}" role="img" aria-label="pirpinto">'
               f'<title>pirpinto</title>{rects_svg(cs, 0, (alto - h*k)/2, k)}'
               f'<g transform="translate({mw + gap:.1f},0)"><path d="{d}" fill="{color}"/>'
               f'<rect x="{cur_x:.1f}" y="{base - cur_h:.1f}" width="{cur_w:.1f}" height="{cur_h}" fill="{SOL}"/></g></svg>')
        open(os.path.join(COMUN, nombre + ".svg"), "w").write(svg)
    for nombre, osc in (("mariposa-oscuro", True), ("mariposa-claro", False)):
        cs, w, h = celdas(MARIPOSA, color_mariposa(osc))
        open(os.path.join(COMUN, nombre + ".svg"), "w").write(glifo_svg(cs, w, h, "pirpinto"))


def iconos_app(app, grilla):
    carpeta = os.path.join(ROOT, app, "icons")
    os.makedirs(carpeta, exist_ok=True)
    titulo = app.capitalize() + " de pirpinto"
    cs, w, h = celdas(grilla, color_app(OSC))
    csl, _, _ = celdas(grilla, color_app(CLA))
    open(os.path.join(carpeta, "glifo.svg"), "w").write(glifo_svg(cs, w, h, titulo))
    open(os.path.join(carpeta, "glifo-claro.svg"), "w").write(glifo_svg(csl, w, h, titulo))
    open(os.path.join(carpeta, "icon.svg"), "w").write(icono_svg(cs, w, h, titulo))
    open(os.path.join(carpeta, "favicon.svg"), "w").write(icono_svg(cs, w, h, titulo, frac=0.7, redondo=True))
    icono_png(cs, w, h, 192, os.path.join(carpeta, "icon-192.png"))
    icono_png(cs, w, h, 512, os.path.join(carpeta, "icon-512.png"))
    icono_png(cs, w, h, 512, os.path.join(carpeta, "maskable-512.png"), frac=0.5)
    icono_png(cs, w, h, 180, os.path.join(carpeta, "apple-touch-icon.png"))
    icono_png(cs, w, h, 1024, os.path.join(carpeta, "icon-1024.png"))
    icono_png(cs, w, h, 64, os.path.join(carpeta, "favicon-64.png"), frac=0.7, redondo=True)


if __name__ == "__main__":
    os.makedirs(COMUN, exist_ok=True)
    logos()
    for app, g in APPS.items():
        iconos_app(app, g)
    # Ícono del índice (mariposa)
    cs, w, h = celdas(MARIPOSA, color_mariposa(True))
    carpeta = os.path.join(ROOT, "icons")
    os.makedirs(carpeta, exist_ok=True)
    open(os.path.join(carpeta, "favicon.svg"), "w").write(icono_svg(cs, w, h, "pirpinto", frac=0.7, redondo=True))
    icono_png(cs, w, h, 192, os.path.join(carpeta, "icon-192.png"))
    icono_png(cs, w, h, 512, os.path.join(carpeta, "icon-512.png"))
    icono_png(cs, w, h, 180, os.path.join(carpeta, "apple-touch-icon.png"))
    print("listo")
