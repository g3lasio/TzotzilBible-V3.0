#!/usr/bin/env python3
"""
refill_from_source.py — Rellena huecos de un maestro desde una fuente
pública de la MISMA EDICIÓN ya verificada por huella (fingerprint.py).

Reglas duras (corrección de fidelidad):
  - SOLO se rellenan celdas VACÍAS; jamás se sobreescribe texto existente
    (única excepción: --replace-books, para realinear libros que una fase
    anterior rellenó desde OTRA impresión — caso NTV Cantares/Hechos).
  - Si la fuente tampoco trae el versículo, queda vacío: es la omisión
    propia de la edición, no un hueco a «completar» con otra traducción.
  - --ortho alinea el texto rellenado a la ortografía moderna dominante
    del maestro (solo tildes de «solo»/demostrativos; ni una palabra más).

La fuente es la cache de bg_fetch.py (o compatible): <CODIGO>-<libro>.json
con {capítulo: {versículo: texto, _fused: [[a, b], ...]}}.

Uso:
  python3 scripts/data/refill_from_source.py <maestro> <dir> <CODIGO> \
      [--books 19,25] [--ortho] [--replace-books 22,44]
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from versions_map import MASTERS_DIR  # noqa: E402
from textnorm import ortho  # noqa: E402


def load_source(src_dir: Path, code: str, book_id: int) -> dict:
    cache = src_dir / f"{code}-{book_id}.json"
    if not cache.exists():
        return {}
    raw = json.loads(cache.read_text(encoding="utf-8"))
    out: dict[tuple, str] = {}
    for ch, verses in raw.items():
        for v, text in verses.items():
            if v.startswith("_"):
                continue
            out[(book_id, int(ch), int(v))] = text
    return out


def main() -> int:
    master_id, src_dir, code = sys.argv[1], Path(sys.argv[2]), sys.argv[3]
    args = sys.argv[4:]
    books = None
    if "--books" in args:
        books = {int(x) for x in args[args.index("--books") + 1].split(",")}
    replace_books: set[int] = set()
    if "--replace-books" in args:
        replace_books = {
            int(x) for x in args[args.index("--replace-books") + 1].split(",")
        }
    use_ortho = "--ortho" in args

    path = MASTERS_DIR / f"{master_id}.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    book_ids = sorted({r["book_id"] for r in rows if books is None or r["book_id"] in books})
    filled = replaced = still_empty = src_missing_chapters = 0
    per_book: dict[int, list[int]] = {}
    for book_id in book_ids:
        src = load_source(src_dir, code, book_id)
        f = r_ = e = 0
        chapters_in_src = {c for (b, c, v) in src}
        chapters_in_master = {r["chapter"] for r in rows if r["book_id"] == book_id}
        src_missing_chapters += len(chapters_in_master - chapters_in_src)
        for row in rows:
            if row["book_id"] != book_id:
                continue
            ref = (row["book_id"], row["chapter"], row["verse"])
            current = (row.get("text") or "").strip()
            new_text = src.get(ref, "")
            if use_ortho and new_text:
                new_text = ortho(new_text)
            if book_id in replace_books:
                if new_text and new_text != current:
                    row["text"] = new_text
                    r_ += 1
                elif not new_text and current:
                    # La impresión correcta NO trae texto aquí: se retira
                    # el de la impresión equivocada (omisión de su edición).
                    row["text"] = ""
                    r_ += 1
            elif not current:
                if new_text:
                    row["text"] = new_text
                    f += 1
                else:
                    e += 1
        per_book[book_id] = [f, r_, e]
        filled += f
        replaced += r_
        still_empty += e
    path.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    for book_id, (f, r_, e) in per_book.items():
        if f or r_ or e:
            print(f"  libro {book_id}: rellenados {f}, realineados {r_}, "
                  f"siguen vacíos {e} (omisión de la edición o sin fuente)")
    print(f"{master_id} ← {code}: TOTAL rellenados {filled}, "
          f"realineados {replaced}, siguen vacíos {still_empty}, "
          f"capítulos sin fuente {src_missing_chapters}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
