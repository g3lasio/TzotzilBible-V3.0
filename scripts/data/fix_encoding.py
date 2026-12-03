#!/usr/bin/env python3
"""
fix_encoding.py — Corrige la corrupción de codificación «Ã» en los datos bíblicos.

La fuente original perdió la vocal mayúscula acentuada inicial de varios
nombres propios en el texto tzotzil: «Ã» apareció en lugar de «É» (y «Ú»
en JESÃS). Este script aplica las correcciones exactas, verificadas contra
la columna RV1960 de cada versículo, sobre los archivos maestros JSON.

Uso:  python3 scripts/data/fix_encoding.py [--check]
  --check   Solo reporta cuántas apariciones quedan (no escribe).
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

# Correcciones exactas (orden: las más largas primero para no pisar prefijos).
REPLACEMENTS = [
    ("JESÃS", "JESÚS"),   # Juan 19:19 — Ã = Ú
    ("Ãseme", "Éseme"),   # Josué 15:29 — Esem
    ("Ãtere", "Étere"),   # Josué 15:42; 19:7 — Eter
    ("Ãlefe", "Élefe"),   # Josué 18:28 — Elef
    ("Ãhele", "Éhele"),   # 1 Crónicas 3:20 — Ohel
    ("Ãbere", "Ébere"),   # Nehemías 12:20; Lucas 3:35 — Eber
    ("Ãlef", "Élef"),     # Josué 19:33 — Helef
    ("Ãsem", "Ésem"),     # 1 Crónicas 4:29 — Ezem
    ("Ãber", "Éber"),     # Lucas 3:35 — Heber
]

MASTER_FILES = [
    ROOT / "assets" / "bible_data" / "all_verses.json",
] + sorted((ROOT / "data" / "masters").glob("*.json"))


def fix_text(text: str) -> tuple[str, int]:
    count = 0
    for bad, good in REPLACEMENTS:
        n = text.count(bad)
        if n:
            text = text.replace(bad, good)
            count += n
    return text, count


def main() -> int:
    check_only = "--check" in sys.argv
    total = 0
    for path in MASTER_FILES:
        if path.name == "metadata.json" or not path.exists():
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            continue
        file_fixes = 0
        for row in data:
            for key, value in row.items():
                if isinstance(value, str) and "Ã" in value:
                    new_value, n = fix_text(value)
                    if n:
                        row[key] = new_value
                        file_fixes += n
        if file_fixes:
            total += file_fixes
            print(f"{path.relative_to(ROOT)}: {file_fixes} correcciones")
            if not check_only:
                path.write_text(
                    json.dumps(data, ensure_ascii=False, indent=None),
                    encoding="utf-8",
                )
    print(f"TOTAL: {total} correcciones" + (" (solo chequeo)" if check_only else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
