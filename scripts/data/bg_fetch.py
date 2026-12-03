#!/usr/bin/env python3
"""
bg_fetch.py — Extractor de capítulos desde BibleGateway (fuente pública
de la misma edición; uso no comercial, documentado en el reporte de la
corrección de fidelidad).

Descarga la página de un capítulo y extrae el texto por versículo:
  - Solo el bloque `passage-content`.
  - Fuera encabezados de sección (h1–h6) y títulos de salmo: los maestros
    de la app no los llevan dentro del versículo (salvo LBLA, ya completa).
  - Fuera <sup> (números de versículo, notas al pie) y chapternum.
  - Los versículos partidos en varias líneas/poesía se unen con espacio.

Cache en disco: cada capítulo se guarda como JSON en el directorio de
salida; si ya existe, no se vuelve a descargar.

Uso:
  python3 scripts/data/bg_fetch.py <VERSION_BG> <dir-salida> \
      <libro_id>:<capítulos separados por coma o rangos> [...]

  p. ej. python3 scripts/data/bg_fetch.py DHH /tmp/bible-src 19:1-150 40:1-28
"""
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from versions_map import load_books  # noqa: E402

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36"}
REF_RE = re.compile(r"^([A-Za-z0-9]+)-(\d+)-(\d+)$")
# Algunas ediciones (DHH/TLA) fusionan versículos en un solo span:
# class="text Gen-1-14-Gen-1-15" con versenum "14-15".
RANGE_RE = re.compile(r"^([A-Za-z0-9]+)-(\d+)-(\d+)-[A-Za-z0-9]+-\d+-(\d+)$")


class PassageParser(HTMLParser):
    """Extrae {versículo: texto} de UN capítulo dentro de passage-content.

    Los segmentos se guardan crudos con marcas <br/>: al unir, dos trozos
    sin espacio en el HTML (BG parte palabras por estilo, p. ej. versalitas)
    se pegan sin espacio; el resto se une con un espacio.
    """

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.in_passage = 0          # profundidad de div dentro de passage-content
        self.skip_depth = 0          # dentro de h1-h6 / sup / chapternum
        self.muted = 0               # dentro de div.footnotes / div.crossrefs
        self.current = None          # (capítulo, versículo) activo
        self.verses: dict[tuple, list[str]] = {}
        self._span_stack: list[str] = []  # 'ref' | 'skip' | 'plain' por span abierto
        self._div_stack: list[bool] = []  # True si el div abierto es muteado

    def handle_starttag(self, tag, attrs):
        attrs_d = dict(attrs)
        cls = attrs_d.get("class", "") or ""
        classes = cls.split()
        if tag == "div" and "passage-content" in classes and not self.in_passage:
            self.in_passage = 1
            self._div_stack.append(False)
            return
        if self.in_passage:
            if tag == "div":
                self.in_passage += 1
                mute = any(c in classes for c in ("footnotes", "crossrefs"))
                self._div_stack.append(mute)
                if mute:
                    self.muted += 1
                return
            if self.muted:
                return
            if tag == "br":
                if self.current:
                    self.verses[self.current].append("\n")
                return
            if tag in ("h1", "h2", "h3", "h4", "h5", "h6", "sup"):
                self.skip_depth += 1
            if tag == "span" and "chapternum" in classes:
                self.skip_depth += 1
                self._span_stack.append("skip")
                return
            if tag == "span":
                ref = next(
                    (c for c in classes if REF_RE.match(c) or RANGE_RE.match(c)),
                    None,
                )
                if "text" in classes and ref:
                    rm = RANGE_RE.match(ref)
                    if rm:
                        ch, a, b = int(rm.group(2)), int(rm.group(3)), int(rm.group(4))
                        # Clave especial "a-b": fetch_chapter la expande a
                        # cada versículo del rango (convención del maestro:
                        # el texto fusionado vive en cada slot del rango).
                        self.current = (ch, f"{a}-{b}")
                    else:
                        m = REF_RE.match(ref)
                        self.current = (int(m.group(2)), int(m.group(3)))
                    self.verses.setdefault(self.current, [])
                    self._span_stack.append("ref")
                else:
                    self._span_stack.append("plain")

    def handle_endtag(self, tag):
        if not self.in_passage:
            return
        if tag == "div":
            self.in_passage -= 1
            if self._div_stack:
                if self._div_stack.pop():
                    self.muted -= 1
            return
        if self.muted:
            return
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6", "sup") and self.skip_depth:
            self.skip_depth -= 1
        if tag == "span":
            if self._span_stack:
                kind = self._span_stack.pop()
                if kind == "skip" and self.skip_depth:
                    self.skip_depth -= 1
            # el span de texto NO cierra el versículo: BG parte los
            # versículos en varios spans con la misma referencia.

    def handle_data(self, data):
        if self.in_passage and not self.skip_depth and not self.muted and self.current:
            self.verses[self.current].append(data)


def clean(parts: list[str]) -> str:
    # Unión por segmentos: sin espacio SOLO cuando el HTML tampoco lo
    # trae en ninguno de los dos lados (palabra partida por estilo);
    # los <br/> llegan como "\n" y fuerzan espacio.
    out = ""
    for p in parts:
        if not p:
            continue
        if not out:
            out = p
            continue
        if out[-1].isspace() or p[0].isspace():
            out += p
        elif out[-1].isalnum() and p[0].isalnum() and out[-1] != "\n":
            # posible palabra partida; si alguno de los dos lados traía
            # espacio ya se resolvió arriba. Sin espacio en el HTML =
            # misma palabra.
            out += p
        else:
            out += " " + p
    t = out.replace("\xa0", " ")
    t = re.sub(r"\s+", " ", t)
    # BG separa la puntuación en spans propios en algunas ediciones
    # (Lockman): «tierra .» debe volver a «tierra.».
    t = re.sub(r"\s+([.,;:!?])", r"\1", t)
    t = re.sub(r"\s+»", "»", t)
    t = re.sub(r"«\s+", "«", t)
    # BG parte «¿Quién» en dos spans: la apertura nunca lleva espacio.
    t = re.sub(r"([¿¡])\s+", r"\1", t)
    return t.strip()


def fetch_chapter(version: str, book_name: str, chapter: int) -> tuple[dict, list]:
    """Devuelve ({versículo: texto}, [[a, b], ...] fusiones del capítulo)."""
    q = urllib.parse.quote(f"{book_name} {chapter}")
    url = f"https://www.biblegateway.com/passage/?search={q}&version={version}"
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as resp:
        html = resp.read().decode("utf-8", "replace")
    parser = PassageParser()
    parser.feed(html)
    verses: dict[int, str] = {}
    fused: list[list[int]] = []
    for (ch, v), parts in parser.verses.items():
        if ch != chapter:
            continue
        text = clean(parts)
        if not text:
            continue
        if isinstance(v, str) and "-" in v:
            a, b = (int(x) for x in v.split("-", 1))
            fused.append([a, b])
            for vv in range(a, b + 1):
                verses[vv] = text
        else:
            verses[int(v)] = text
    return verses, fused


def parse_spec(spec: str) -> tuple[int, list[int]]:
    book_id, chapters = spec.split(":", 1)
    out: list[int] = []
    for part in chapters.split(","):
        if "-" in part:
            a, b = part.split("-", 1)
            out.extend(range(int(a), int(b) + 1))
        else:
            out.append(int(part))
    return int(book_id), out


def main() -> int:
    version, out_dir = sys.argv[1], Path(sys.argv[2])
    out_dir.mkdir(parents=True, exist_ok=True)
    books = {b["id"]: b["name"] for b in load_books()}
    total_ok = total_fail = 0
    for spec in sys.argv[3:]:
        book_id, chapters = parse_spec(spec)
        cache = out_dir / f"{version}-{book_id}.json"
        book_data: dict[str, dict] = {}
        if cache.exists():
            book_data = json.loads(cache.read_text(encoding="utf-8"))
        for ch in chapters:
            if str(ch) in book_data:
                continue
            try:
                verses, fused = fetch_chapter(version, books[book_id], ch)
            except Exception as e:  # noqa: BLE001
                print(f"  ✗ {version} {books[book_id]} {ch}: {e}")
                total_fail += 1
                continue
            if not verses:
                print(f"  ✗ {version} {books[book_id]} {ch}: sin versículos extraídos")
                total_fail += 1
                continue
            entry = {str(v): t for v, t in verses.items()}
            if fused:
                entry["_fused"] = fused
            book_data[str(ch)] = entry
            total_ok += 1
            time.sleep(0.35)
        cache.write_text(json.dumps(book_data, ensure_ascii=False), encoding="utf-8")
        print(f"{version} libro {book_id} ({books[book_id]}): "
              f"{len(book_data)} capítulos en cache")
    print(f"Capítulos nuevos: {total_ok}; fallos: {total_fail}")
    return 0 if total_fail == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
