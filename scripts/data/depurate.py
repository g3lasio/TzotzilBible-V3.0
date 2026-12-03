#!/usr/bin/env python3
"""
depurate.py — DEPURACIÓN (corrección de fidelidad, bloque B).

Deja como VACÍOS (omisión visible «—» con nota en la app) los slots que
hoy contienen residuo sin texto, para que ninguna versión muestre
basura tipográfica como si fuera el versículo:

  1. Slots cuyo «texto» no contiene ni una letra (solo puntuación o
     corchetes): los 35 detectados por la revisión de fidelidad —
     RVA2015: 13 signos sueltos de sus omisiones de diseño;
     VBL: Mc 11:26 «.»; PDDPT: 21 «]]» (20 pasajes que la PDT imprime
     entre corchetes como secundarios + Job 20:29, residuo de nota).
  2. RV1960 Apoc 12:18: la nota-placeholder de su fuente («Versículo no
     traducido debido a manuscritos originales») no es texto bíblico;
     es diferencia de versificación (el contenido abre 13:1).

No toca ningún otro texto. Idempotente: imprime cada cambio.
Uso: python3 scripts/data/depurate.py
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from versions_map import VERSIONS, MASTERS_DIR, load_books  # noqa: E402

NAME_TO_ID = {b["name"]: b["id"] for b in load_books()}

LETTER = re.compile(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]")
# Placeholders documentados que SÍ contienen letras pero no son texto.
PLACEHOLDERS = {
    ("rv1960", 66, 12, 18),
}


def main() -> int:
    changes = 0
    for vid in VERSIONS:
        path = MASTERS_DIR / f"{vid}.json"
        rows = json.loads(path.read_text(encoding="utf-8"))
        dirty = False
        for row in rows:
            text = row.get("text") or ""
            if not text.strip():
                continue
            book_id = row.get("book_id") or NAME_TO_ID[row["book_name"]]
            ref = (vid, book_id, row["chapter"], row["verse"])
            if not LETTER.search(text) or ref in PLACEHOLDERS:
                print(f"  {vid} {book_id}:{row['chapter']}:{row['verse']} "
                      f"{text!r} -> ''")
                row["text"] = ""
                dirty = True
                changes += 1
        if dirty:
            path.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    print(f"Depuración: {changes} slots dejados como omisión visible.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
