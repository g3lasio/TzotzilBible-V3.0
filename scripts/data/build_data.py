#!/usr/bin/env python3
"""
build_data.py — Pipeline ÚNICO de datos (Fase 1).

Fuente de verdad: data/masters/*.json (un JSON por versión).
Genera:
  1. assets/bible.db — LA base completa que viaja dentro de la app:
     libros, promesas, las 15 versiones del catálogo con su texto
     COMPLETO según su edición (esquema ancho, una columna por versión),
     los deuterocanónicos de DHH y TLA (tablas deutero_books /
     deutero_verses dentro de la misma base) y el índice FTS5 de
     búsqueda. TODO INCLUIDO (decisión del dueño, 17-dic-2026): no
     existen paquetes ni importaciones en tiempo de ejecución; la base
     nace completa en tiempo de construcción y la app solo la abre.
  2. assets/data-manifest.json — manifiesto con conteos y estado por
     versión (verificado por scripts/data/verify_bundled_db.py).
  3. assets/server-packs/all_verses_slim.json — JSON ligero SOLO para
     la vista web (tzotzil + RV1960); no viaja en la app nativa.

Antes de generar corre la puerta de validación (validate_data.py): si una
versión liberable baja de 99.9% o hay corrupción de codificación, ABORTA.

Uso: python3 scripts/data/build_data.py [--skip-gate]
"""
import json
import sqlite3
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from versions_map import VERSIONS, load_master, MASTERS_DIR, REPO_ROOT  # noqa: E402

BUNDLED = list(VERSIONS.keys())  # TODAS las versiones viven en bible.db
ASSETS = REPO_ROOT / "assets"
PACKS_DIR = ASSETS / "server-packs"  # solo queda el JSON slim de la web

# Columna de la tabla ancha `verses` por versión (mapa canónico compartido).
COLUMN = {vid: t[0] for vid, t in VERSIONS.items()}
# 4 = TODO INCLUIDO: las 15 versiones completas + deuterocanónicos dentro
# de bible.db; desaparecen los paquetes y la importación en el teléfono.
DATA_VERSION = 4


def build_bundled_db(masters: dict, deutero_books: list,
                     deutero_rows: dict) -> Path:
    """La base COMPLETA de la app: las 15 versiones con su texto entero
    según su edición y los deuterocanónicos de DHH/TLA, en un solo
    archivo. Nada se importa después en el teléfono: lo que no esté
    aquí, no existe; lo que está aquí, está completo por construcción
    (la verificación corre en verify_bundled_db.py)."""
    out = ASSETS / "bible.db"
    if out.exists():
        out.unlink()
    con = sqlite3.connect(out)
    cur = con.cursor()
    cols_sql = ",\n  ".join(f"{c} TEXT" for c in COLUMN.values())
    cur.executescript(f"""
        CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
        CREATE TABLE books (
            id INTEGER PRIMARY KEY, name TEXT, name_tzotzil TEXT,
            book_number INTEGER, testament TEXT, chapters_count INTEGER
        );
        CREATE TABLE verses (
            id INTEGER PRIMARY KEY, book_id INTEGER, book_name TEXT,
            chapter INTEGER, verse INTEGER,
            {cols_sql}
        );
        CREATE INDEX idx_verses_ref ON verses(book_id, chapter, verse);
        CREATE TABLE promises (id INTEGER PRIMARY KEY, text TEXT, image_url TEXT);
        CREATE VIRTUAL TABLE verses_fts USING fts5(
            text,
            tokenize = "unicode61 remove_diacritics 2",
            content = ''
        );
        CREATE TABLE deutero_books (
            version_id TEXT, id INTEGER, name TEXT, chapters_count INTEGER,
            PRIMARY KEY (version_id, id)
        );
        CREATE TABLE deutero_verses (
            version_id TEXT, book_id INTEGER, chapter INTEGER,
            verse INTEGER, text TEXT,
            PRIMARY KEY (version_id, book_id, chapter, verse)
        );
        CREATE INDEX idx_deutero_verses
            ON deutero_verses(version_id, book_id, chapter);
    """)
    books = json.loads((MASTERS_DIR / "books.json").read_text(encoding="utf-8"))
    for b in books:
        cur.execute(
            "INSERT INTO books VALUES (?,?,?,?,?,?)",
            (b["id"], b["name"], b.get("name_tzotzil", ""), b["book_number"],
             b["testament"], b["chapters_count"]),
        )
    book_name = {b["id"]: b["name"] for b in books}
    tzo = {(r["book_id"], r["chapter"], r["verse"]): r["text"] for r in masters["tzotzil"]}
    version_maps = {
        vid: {(r["book_id"], r["chapter"], r["verse"]): r["text"] for r in masters[vid]}
        for vid in VERSIONS
    }
    ordered_columns = [COLUMN[vid] for vid in VERSIONS]
    rows = []
    fts_rows = []
    vid_counter = 0
    for (book_id, chapter, verse) in sorted(tzo.keys()):
        vid_counter += 1
        texts = [version_maps[vid].get((book_id, chapter, verse), "") for vid in VERSIONS]
        rows.append((vid_counter, book_id, book_name[book_id], chapter, verse, *texts))
        for v_index, text in enumerate(texts):
            if text.strip():
                # El índice guarda el texto SIN apóstrofos (bats'i → batsi):
                # así la búsqueda encuentra la palabra la escribas como la
                # escribas. El texto visible sale de la tabla `verses`.
                fts_text = text.replace("'", "").replace("’", "").replace("ʼ", "")
                # FTS «contentless»: solo vive el índice de tokens, no una
                # segunda copia del texto (eso duplicaba la base: +90 MB).
                # La fila se identifica por rowid = id_del_versículo*100 +
                # índice_de_la_versión (orden de VERSIONS, guardado en meta
                # como 'fts_version_fields'); la app decodifica y lee el
                # texto real de la columna correspondiente de `verses`.
                fts_rows.append((vid_counter * 100 + v_index, fts_text))
    placeholders = ",".join("?" * (5 + len(ordered_columns)))
    cur.executemany(
        f"INSERT INTO verses (id, book_id, book_name, chapter, verse, "
        f"{', '.join(ordered_columns)}) VALUES ({placeholders})", rows)
    cur.executemany("INSERT INTO verses_fts(rowid, text) VALUES (?,?)", fts_rows)
    # Deuterocanónicos DENTRO de la misma base (antes: paquetes .db
    # separados que el teléfono copiaba y validaba al primer uso).
    # chapters_count se deriva de los datos DE CADA VERSIÓN (p. ej. Baruc
    # tiene 6 capítulos en DHH y 5 en TLA: cada edición manda).
    for vid, drows in deutero_rows.items():
        max_chapter: dict[int, int] = {}
        for r in drows:
            if r["text"].strip():
                max_chapter[r["book_id"]] = max(
                    max_chapter.get(r["book_id"], 0), r["chapter"])
        for b in deutero_books:
            if b["id"] in max_chapter:
                cur.execute(
                    "INSERT INTO deutero_books VALUES (?,?,?,?)",
                    (vid, b["id"], b["name"], max_chapter[b["id"]]))
        cur.executemany(
            "INSERT INTO deutero_verses VALUES (?,?,?,?,?)",
            [(vid, r["book_id"], r["chapter"], r["verse"], r["text"])
             for r in drows if r["text"].strip()],
        )
    promises = json.loads((MASTERS_DIR / "promises.json").read_text(encoding="utf-8"))
    for p in promises:
        cur.execute("INSERT INTO promises VALUES (?,?,?)",
                    (p["id"], p["text"], p.get("image_url", "")))
    cur.execute("INSERT INTO meta VALUES ('data_version', ?)", (str(DATA_VERSION),))
    cur.execute("INSERT INTO meta VALUES ('bundled_versions', ?)", (",".join(BUNDLED),))
    cur.execute("INSERT INTO meta VALUES ('fts_version_fields', ?)",
                (",".join(ordered_columns),))
    con.commit()
    cur.execute("VACUUM")
    con.commit()
    con.close()
    return out


def main() -> int:
    if "--skip-gate" not in sys.argv:
        gate = subprocess.run(
            [sys.executable, str(Path(__file__).parent / "validate_data.py")])
        if gate.returncode != 0:
            print("\n⛔ build_data ABORTADO por la puerta de validación.")
            return 1
    masters = {vid: load_master(vid) for vid in VERSIONS}
    deutero_books_path = MASTERS_DIR / "deutero_books.json"
    deutero_books = (
        json.loads(deutero_books_path.read_text(encoding="utf-8"))
        if deutero_books_path.exists() else []
    )
    deutero_rows = {}
    for vid in VERSIONS:
        deutero_path = MASTERS_DIR / "deutero" / f"{vid}.json"
        if deutero_path.exists():
            deutero_rows[vid] = json.loads(
                deutero_path.read_text(encoding="utf-8"))
    bundled = build_bundled_db(masters, deutero_books, deutero_rows)
    size_mb = bundled.stat().st_size / 1e6
    print(f"\nassets/bible.db: {size_mb:.1f} MB (versiones incluidas: {BUNDLED})")
    manifest = {"dataVersion": DATA_VERSION, "bundled": BUNDLED, "versions": {}}
    for vid, meta in VERSIONS.items():
        rows = masters[vid]
        non_empty = sum(1 for r in rows if r["text"].strip())
        entry = {
            "id": vid, "name": meta[1], "language": meta[2],
            "column": COLUMN[vid], "verses": non_empty,
            "coverage": round(100.0 * non_empty / len(rows), 2),
            "bundled": True,
        }
        if vid in deutero_rows:
            drows = deutero_rows[vid]
            entry["deuterocanon"] = {
                "books": len({r["book_id"] for r in drows
                              if r["text"].strip()}),
                "verses": sum(1 for r in drows if r["text"].strip()),
            }
        manifest["versions"][vid] = entry
    (ASSETS / "data-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    # JSON slim para la vista web (tzotzil + RV1960), servido por el
    # backend web; NO viaja dentro de la app nativa.
    books = json.loads((MASTERS_DIR / "books.json").read_text(encoding="utf-8"))
    book_name = {b["id"]: b["name"] for b in books}
    tzo = {(r["book_id"], r["chapter"], r["verse"]): r["text"] for r in masters["tzotzil"]}
    rv = {(r["book_id"], r["chapter"], r["verse"]): r["text"] for r in masters["rv1960"]}
    slim = [
        {"id": i + 1, "book_id": b, "book_name": book_name[b], "chapter": c,
         "verse": v, "text_tzotzil": tzo[(b, c, v)],
         "text_spanish_rv1960": rv.get((b, c, v), "")}
        for i, (b, c, v) in enumerate(sorted(tzo.keys()))
    ]
    (PACKS_DIR / "all_verses_slim.json").write_text(
        json.dumps(slim, ensure_ascii=False), encoding="utf-8")
    print("assets/data-manifest.json escrito; bible.db trae TODO incluido.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
