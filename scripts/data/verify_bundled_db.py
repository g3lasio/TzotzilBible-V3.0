#!/usr/bin/env python3
"""
verify_bundled_db.py — Verificación de la base TODO INCLUIDO.

Abre assets/bible.db (la que viaja dentro de la app) y comprueba, sin
teléfono y sin compilar nada:

  1. Cada versión del catálogo trae en su columna EXACTAMENTE los
     versículos esperados según su edición. La vara se cruza de tres
     fuentes que deben coincidir: el conteo real en la base, el
     manifiesto (assets/data-manifest.json, generado desde los JSON
     maestros) y src/constants/expectedVersions.ts (la vara de la app).
  2. Estructura: 66 libros, 31,105 filas en `verses`, meta
     data_version y bundled_versions completos.
  3. Deuterocanónicos de DHH y TLA dentro de la misma base, con los
     libros y versículos del manifiesto.
  4. El índice FTS5 «contentless» decodifica: una búsqueda real
     (MATCH) devuelve filas cuyo (versículo, versión) decodificado del
     rowid apunta a un texto que contiene la palabra buscada.

Sale con código 1 si cualquier comprobación falla.

Uso: python3 scripts/data/verify_bundled_db.py
"""
import json
import re
import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from versions_map import VERSIONS  # noqa: E402

REPO_ROOT = Path(__file__).resolve().parents[2]
DB_PATH = REPO_ROOT / "assets" / "bible.db"
MANIFEST_PATH = REPO_ROOT / "assets" / "data-manifest.json"
EXPECTED_TS = REPO_ROOT / "src" / "constants" / "expectedVersions.ts"

COLUMN = {vid: t[0] for vid, t in VERSIONS.items()}


def parse_expected_ts() -> dict:
    text = EXPECTED_TS.read_text(encoding="utf-8")
    return {m.group(1): int(m.group(2))
            for m in re.finditer(r"^\s{2}(\w+):\s*(\d+),", text, re.M)}


def main() -> int:
    failures = []
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    expected_ts = parse_expected_ts()
    con = sqlite3.connect(DB_PATH)
    cur = con.cursor()

    meta = dict(cur.execute("SELECT key, value FROM meta"))
    books = cur.execute("SELECT COUNT(*) FROM books").fetchone()[0]
    total_rows = cur.execute("SELECT COUNT(*) FROM verses").fetchone()[0]
    print(f"meta: data_version={meta.get('data_version')} "
          f"libros={books} filas_verses={total_rows}")
    if books != 66:
        failures.append(f"books = {books}, esperado 66")
    if total_rows != 31105:
        failures.append(f"filas en verses = {total_rows}, esperado 31105")
    bundled = (meta.get("bundled_versions") or "").split(",")
    if bundled != list(VERSIONS.keys()):
        failures.append(f"meta bundled_versions = {bundled}")

    print(f"\n{'versión':<10} {'en base':>8} {'manifiesto':>10} "
          f"{'expected.ts':>11}  resultado")
    print("-" * 62)
    fts_total = 0
    for vid in VERSIONS:
        col = COLUMN[vid]
        real = cur.execute(
            f"SELECT COUNT(*) FROM verses "
            f"WHERE {col} IS NOT NULL AND trim({col}) <> ''").fetchone()[0]
        man = manifest["versions"][vid]["verses"]
        exp = expected_ts.get(vid)
        ok = real == man == exp
        fts_total += real
        print(f"{vid:<10} {real:>8} {man:>10} {exp:>11}  "
              f"{'✔ completa según su edición' if ok else '✘ NO COINCIDE'}")
        if not ok:
            failures.append(f"{vid}: base={real} manifiesto={man} ts={exp}")

    # Deuterocanónicos dentro de bible.db
    print("\ndeuterocanónicos (dentro de bible.db):")
    for vid in VERSIONS:
        entry = manifest["versions"][vid].get("deuterocanon")
        if not entry:
            continue
        nb = cur.execute(
            "SELECT COUNT(*) FROM deutero_books WHERE version_id = ?",
            (vid,)).fetchone()[0]
        nv = cur.execute(
            "SELECT COUNT(*) FROM deutero_verses WHERE version_id = ?",
            (vid,)).fetchone()[0]
        ok = nb == entry["books"] and nv == entry["verses"]
        print(f"  {vid:<8} libros={nb} (esp. {entry['books']}) "
              f"versículos={nv} (esp. {entry['verses']})  "
              f"{'✔' if ok else '✘ NO COINCIDE'}")
        if not ok:
            failures.append(f"deutero {vid}: {nb}/{nv} vs {entry}")

    # FTS contentless: total de filas y decodificación de una búsqueda real
    fts_rows = cur.execute("SELECT COUNT(*) FROM verses_fts").fetchone()[0]
    fields = (meta.get("fts_version_fields") or "").split(",")
    print(f"\nFTS: filas={fts_rows} (esperado {fts_total}) "
          f"campos={len(fields)}")
    if fts_rows != fts_total:
        failures.append(f"FTS filas {fts_rows} != suma de versiones {fts_total}")
    if fields != [COLUMN[v] for v in VERSIONS]:
        failures.append("meta fts_version_fields no coincide con VERSIONS")
    hits = cur.execute(
        "SELECT rowid FROM verses_fts WHERE verses_fts MATCH 'amor' "
        "LIMIT 25").fetchall()
    decoded_ok = 0
    for (rowid,) in hits:
        verse_id, v_index = rowid // 100, rowid % 100
        field = fields[v_index]
        row = cur.execute(
            f"SELECT {field} FROM verses WHERE id = ?", (verse_id,)).fetchone()
        if row and "amor" in row[0].lower():
            decoded_ok += 1
    print(f"FTS MATCH 'amor': {len(hits)} filas, {decoded_ok} decodifican "
          f"a un texto que contiene «amor»")
    if not hits or decoded_ok != len(hits):
        failures.append("la decodificación FTS no apunta a los textos correctos")

    size_mb = DB_PATH.stat().st_size / 1e6
    print(f"\nassets/bible.db: {size_mb:.1f} MB")
    if failures:
        print("\n⛔ VERIFICACIÓN FALLIDA:")
        for f in failures:
            print(f"  - {f}")
        return 1
    print("\n✅ VERIFICACIÓN OK: las 15 versiones completas según su "
          "edición, deuterocanónicos incluidos, FTS decodifica.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
