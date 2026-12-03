#!/usr/bin/env python3
"""
fetch_deutero.py — Descarga los libros deuterocanónicos de una edición
que los incluye, desde BibleGateway (fuente pública de la misma edición).

Módulo SEPARADO del canon de 66 (corrección de fidelidad, bloque E):
los deuterocanónicos viven en data/masters/deutero/<versión>.json con
ids de libro 101+, fuera de la puerta de cobertura de los 66. Solo se
carga una versión si su edición de referencia los incluye Y la fuente
pública los sirve (DHH en su edición con deuterocanónicos y TLA en la
suya; TLAI y PDT no los sirvieron en BibleGateway → no se cargan).

BibleGateway busca estos libros por su nombre en inglés. Se prueban los
capítulos en orden y se corta en el primer capítulo vacío.

Uso: python3 scripts/data/fetch_deutero.py <CODIGO_BG> <maestro>
     p. ej. python3 scripts/data/fetch_deutero.py DHH dhh
"""
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bg_fetch import PassageParser, clean, UA  # noqa: E402
from versions_map import MASTERS_DIR  # noqa: E402

# id módulo, nombre visible, nombre BG, tope de capítulos a probar
DEUTERO_BOOKS = [
    (101, "Tobías", "Tobit", 14),
    (102, "Judit", "Judith", 16),
    (103, "Ester (texto griego)", "Esther (Greek)", 10),
    (104, "Sabiduría", "Wisdom", 19),
    (105, "Eclesiástico", "Sirach", 51),
    (106, "Baruc", "Baruch", 6),
    (107, "Oración de Azarías", "Prayer of Azariah", 1),
    (108, "Susana", "Susanna", 1),
    (109, "Bel y el Dragón", "Bel and the Dragon", 1),
    (110, "1 Macabeos", "1 Maccabees", 16),
    (111, "2 Macabeos", "2 Maccabees", 15),
]


def fetch(bg_code: str, bg_name: str, chapter: int) -> dict:
    q = urllib.parse.quote(f"{bg_name} {chapter}")
    url = f"https://www.biblegateway.com/passage/?search={q}&version={bg_code}"
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as resp:
        html = resp.read().decode("utf-8", "replace")
    parser = PassageParser()
    parser.feed(html)
    verses: dict[int, str] = {}
    for (ch, v), parts in parser.verses.items():
        if ch != chapter:
            continue
        text = clean(parts)
        if not text:
            continue
        if isinstance(v, str) and "-" in v:
            a, b = (int(x) for x in v.split("-", 1))
            for vv in range(a, b + 1):
                verses[vv] = text
        else:
            verses[int(v)] = text
    return verses


def main() -> int:
    bg_code, master_id = sys.argv[1], sys.argv[2]
    rows: list[dict] = []
    book_meta: list[dict] = []
    for book_id, name, bg_name, max_ch in DEUTERO_BOOKS:
        chapters = 0
        count = 0
        for ch in range(1, max_ch + 1):
            try:
                verses = fetch(bg_code, bg_name, ch)
            except Exception as e:  # noqa: BLE001
                print(f"  ✗ {bg_name} {ch}: {e}")
                break
            if not verses:
                break
            chapters += 1
            for v in sorted(verses):
                rows.append({
                    "book_id": book_id, "book_name": name,
                    "chapter": ch, "verse": v, "text": verses[v],
                })
                count += 1
            time.sleep(0.35)
        if chapters:
            book_meta.append({
                "id": book_id, "name": name, "chapters_count": chapters,
            })
            print(f"  {name}: {chapters} capítulos, {count} versículos")
        else:
            print(f"  {name}: la fuente no lo sirve — no se carga")
    out_dir = MASTERS_DIR / "deutero"
    out_dir.mkdir(exist_ok=True)
    (out_dir / f"{master_id}.json").write_text(
        json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    books_path = MASTERS_DIR / "deutero_books.json"
    books: dict[str, dict] = {}
    if books_path.exists():
        books = {b["id"]: b for b in json.loads(
            books_path.read_text(encoding="utf-8"))}
    for b in book_meta:
        books.setdefault(b["id"], b)
    books_path.write_text(
        json.dumps(sorted(books.values(), key=lambda b: b["id"]),
                   ensure_ascii=False, indent=1),
        encoding="utf-8")
    print(f"{master_id}: {len(rows)} versículos deuterocanónicos "
          f"en {len(book_meta)} libros")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
