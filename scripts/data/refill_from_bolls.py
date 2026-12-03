#!/usr/bin/env python3
"""
refill_from_bolls.py — Rellena huecos de versiones desde la descarga
completa pública de bolls.life (https://bolls.life/static/translations/).

SOLO se rellenan celdas VACÍAS de los libros indicados; jamás se
sobreescribe texto existente del maestro. La verificación de ediciones
(2026-12-02) mostró:
  - LBLA (bolls) = misma traducción que el maestro; se rellena Salmos.
  - NTV  (bolls) = misma traducción (impresión posterior); se rellenan
    Cantares y Hechos, libros completos internamente consistentes.
  - PDT (bolls) = EDICIÓN DISTINTA a la del maestro PDDPT (0% de
    coincidencia) → NO se usa. PDDPT queda detenido.

Uso: python3 scripts/data/refill_from_bolls.py <dir-con-jsons-de-bolls>
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from versions_map import MASTERS_DIR  # noqa: E402

# maestro -> (código bolls, libros a rellenar)
JOBS = {
    "lbla": ("LBLA", {19}),
    "ntv": ("NTV", {22, 44}),
}


def clean(text: str) -> str:
    t = text or ""
    t = re.sub(r"<br\s*/?>", " ", t)
    t = re.sub(r"<[^>]+>", "", t)
    t = t.replace("•", "")  # marca tipográfica de palabra suplida (LBLA en bolls)
    t = t.strip().strip("'").strip()
    return re.sub(r"\s+", " ", t)


def main() -> int:
    src_dir = Path(sys.argv[1])
    for master_id, (code, books) in JOBS.items():
        src = json.loads((src_dir / f"{code}.json").read_text(encoding="utf-8"))
        src_map = {
            (r["book"], r["chapter"], r["verse"]): clean(r["text"])
            for r in src
            if r["book"] in books
        }
        path = MASTERS_DIR / f"{master_id}.json"
        rows = json.loads(path.read_text(encoding="utf-8"))
        filled = 0
        still_empty = 0
        for row in rows:
            if row["book_id"] in books and not (row.get("text") or "").strip():
                new_text = src_map.get((row["book_id"], row["chapter"], row["verse"]), "")
                if new_text:
                    row["text"] = new_text
                    filled += 1
                else:
                    still_empty += 1
        path.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
        print(f"{master_id}: rellenados {filled}, siguen vacíos {still_empty} "
              f"(omisiones propias de la traducción)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
