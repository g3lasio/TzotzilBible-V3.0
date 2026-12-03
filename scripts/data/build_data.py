#!/usr/bin/env python3
"""
build_data.py — Pipeline ÚNICO de datos (Fase 1).

Fuente de verdad: data/masters/*.json (un JSON por versión).
Genera:
  1. assets/bible.db — base LIGERA incluida en la app: libros, promesas y
     SOLO las versiones incluidas (tzotzil + RV1960), con el esquema ancho
     que usa la app (una columna por versión) e índice FTS5 de búsqueda.
  2. assets/server-packs/<version>.db — un paquete descargable por versión
     extra (tabla pack_verses), para servirse desde el servidor de paquetes.
  3. assets/data-manifest.json — manifiesto con conteos y estado por versión.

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

BUNDLED = ["tzotzil", "rv1960"]  # versiones incluidas en la app
ASSETS = REPO_ROOT / "assets"
PACKS_DIR = ASSETS / "server-packs"

# Columna de la tabla ancha `verses` por versión (mapa canónico compartido).
COLUMN = {vid: t[0] for vid, t in VERSIONS.items()}
DATA_VERSION = 3  # 3 = corrección de fidelidad (rellenos, puerta v2, deuterocanónicos)


def build_bundled_db(masters: dict) -> Path:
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
            text, version_field UNINDEXED, book_id UNINDEXED,
            chapter UNINDEXED, verse UNINDEXED, book_name UNINDEXED,
            tokenize = "unicode61 remove_diacritics 2"
        );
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
    bundled_maps = {
        vid: {(r["book_id"], r["chapter"], r["verse"]): r["text"] for r in masters[vid]}
        for vid in BUNDLED
    }
    rows = []
    fts_rows = []
    vid_counter = 0
    for (book_id, chapter, verse) in sorted(tzo.keys()):
        vid_counter += 1
        values = {COLUMN[v]: bundled_maps[v].get((book_id, chapter, verse), "") for v in BUNDLED}
        rows.append((vid_counter, book_id, book_name[book_id], chapter, verse,
                     values[COLUMN["tzotzil"]], values[COLUMN["rv1960"]]))
        for v in BUNDLED:
            text = values[COLUMN[v]]
            if text.strip():
                # El índice guarda el texto SIN apóstrofos (bats'i → batsi):
                # así la búsqueda encuentra la palabra la escribas como la
                # escribas. El texto visible sale de la tabla `verses`.
                fts_text = text.replace("'", "").replace("’", "").replace("ʼ", "")
                fts_rows.append((fts_text, COLUMN[v], book_id, chapter, verse, book_name[book_id]))
    cur.executemany(
        "INSERT INTO verses (id, book_id, book_name, chapter, verse, text_tzotzil,"
        " text_spanish_rv1960) VALUES (?,?,?,?,?,?,?)", rows)
    cur.executemany("INSERT INTO verses_fts VALUES (?,?,?,?,?,?)", fts_rows)
    promises = json.loads((MASTERS_DIR / "promises.json").read_text(encoding="utf-8"))
    for p in promises:
        cur.execute("INSERT INTO promises VALUES (?,?,?)",
                    (p["id"], p["text"], p.get("image_url", "")))
    cur.execute("INSERT INTO meta VALUES ('data_version', ?)", (str(DATA_VERSION),))
    cur.execute("INSERT INTO meta VALUES ('bundled_versions', ?)", (",".join(BUNDLED),))
    con.commit()
    cur.execute("VACUUM")
    con.commit()
    con.close()
    return out


def build_pack(vid: str, rows: list) -> Path:
    PACKS_DIR.mkdir(parents=True, exist_ok=True)
    out = PACKS_DIR / f"{vid}.db"
    if out.exists():
        out.unlink()
    con = sqlite3.connect(out)
    cur = con.cursor()
    cur.executescript("""
        CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
        CREATE TABLE pack_verses (
            book_id INTEGER, chapter INTEGER, verse INTEGER, text TEXT,
            PRIMARY KEY (book_id, chapter, verse)
        );
    """)
    cur.executemany(
        "INSERT INTO pack_verses VALUES (?,?,?,?)",
        [(r["book_id"], r["chapter"], r["verse"], r["text"]) for r in rows if r["text"].strip()],
    )
    cur.execute("INSERT INTO meta VALUES ('version_id', ?)", (vid,))
    cur.execute("INSERT INTO meta VALUES ('column', ?)", (COLUMN[vid],))
    cur.execute("INSERT INTO meta VALUES ('data_version', ?)", (str(DATA_VERSION),))
    con.commit()
    cur.execute("VACUUM")
    con.commit()
    con.close()
    return out


def build_deutero_pack(vid: str, books: list, rows: list) -> Path:
    """Paquete del módulo deuterocanónico de una versión (bloque E):
    base separada con sus propios libros (ids 101+) y versículos.
    Vive FUERA de la puerta de los 66 y de la tabla ancha de bible.db."""
    PACKS_DIR.mkdir(parents=True, exist_ok=True)
    out = PACKS_DIR / f"{vid}-deutero.db"
    if out.exists():
        out.unlink()
    con = sqlite3.connect(out)
    cur = con.cursor()
    cur.executescript("""
        CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
        CREATE TABLE deutero_books (
            id INTEGER PRIMARY KEY, name TEXT, chapters_count INTEGER
        );
        CREATE TABLE deutero_verses (
            book_id INTEGER, chapter INTEGER, verse INTEGER, text TEXT,
            PRIMARY KEY (book_id, chapter, verse)
        );
    """)
    # chapters_count se deriva de los datos DE ESTA VERSIÓN (p. ej. Baruc
    # tiene 6 capítulos en DHH y 5 en TLA: cada edición manda).
    max_chapter: dict[int, int] = {}
    for r in rows:
        if r["text"].strip():
            max_chapter[r["book_id"]] = max(
                max_chapter.get(r["book_id"], 0), r["chapter"])
    for b in books:
        if b["id"] in max_chapter:
            cur.execute("INSERT INTO deutero_books VALUES (?,?,?)",
                        (b["id"], b["name"], max_chapter[b["id"]]))
    cur.executemany(
        "INSERT INTO deutero_verses VALUES (?,?,?,?)",
        [(r["book_id"], r["chapter"], r["verse"], r["text"])
         for r in rows if r["text"].strip()],
    )
    cur.execute("INSERT INTO meta VALUES ('version_id', ?)", (vid,))
    cur.execute("INSERT INTO meta VALUES ('kind', 'deutero')")
    cur.execute("INSERT INTO meta VALUES ('data_version', ?)", (str(DATA_VERSION),))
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
    bundled = build_bundled_db(masters)
    size_mb = bundled.stat().st_size / 1e6
    print(f"\nassets/bible.db: {size_mb:.1f} MB (versiones incluidas: {BUNDLED})")
    manifest = {"dataVersion": DATA_VERSION, "bundled": BUNDLED, "versions": {}}
    deutero_books_path = MASTERS_DIR / "deutero_books.json"
    deutero_books = (
        json.loads(deutero_books_path.read_text(encoding="utf-8"))
        if deutero_books_path.exists() else []
    )
    for vid, meta in VERSIONS.items():
        rows = masters[vid]
        non_empty = sum(1 for r in rows if r["text"].strip())
        entry = {
            "id": vid, "name": meta[1], "language": meta[2],
            "column": COLUMN[vid], "verses": non_empty,
            "coverage": round(100.0 * non_empty / len(rows), 2),
            "bundled": vid in BUNDLED,
        }
        if vid not in BUNDLED:
            pack = build_pack(vid, rows)
            entry["packFile"] = f"{vid}.db"
            entry["packMB"] = round(pack.stat().st_size / 1e6, 2)
        deutero_path = MASTERS_DIR / "deutero" / f"{vid}.json"
        if deutero_path.exists():
            drows = json.loads(deutero_path.read_text(encoding="utf-8"))
            dpack = build_deutero_pack(vid, deutero_books, drows)
            entry["deuterocanon"] = {
                "books": len({r["book_id"] for r in drows}),
                "verses": sum(1 for r in drows if r["text"].strip()),
                "packFile": f"{vid}-deutero.db",
                "packMB": round(dpack.stat().st_size / 1e6, 2),
            }
        manifest["versions"][vid] = entry
    (ASSETS / "data-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    # JSON slim para la vista web (tzotzil + RV1960), servido junto a los
    # paquetes; NO viaja dentro de la app nativa.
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
    print("assets/data-manifest.json escrito; paquetes en assets/server-packs/")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
