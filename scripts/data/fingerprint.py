#!/usr/bin/env python3
"""
fingerprint.py — HUELLA DE EDICIÓN (corrección de fidelidad, bloque C).

Antes de rellenar una versión desde una fuente candidata se comprueba que
la fuente sea LA MISMA EDICIÓN que el texto ya presente en el maestro:
muestreo de versículos EXISTENTES (nunca de los huecos) repartidos por
varios libros, comparados palabra por palabra tras una normalización
ligera (espacios y comillas). Si la coincidencia no es alta, la fuente se
rechaza entera: prohibido crear versiones Frankenstein (lección del PDT
de bolls: 0% de coincidencia con el PDDPT del maestro).

Uso:
  python3 scripts/data/fingerprint.py <version_maestro> <dir-fuente-bg> <VERSION_BG>
Lee la cache de bg_fetch.py: <dir>/<VERSION_BG>-<libro>.json
Imprime tasa de coincidencia exacta y normalizada + ejemplos de diferencias.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from versions_map import load_master  # noqa: E402
from textnorm import norm, ortho  # noqa: E402


def main() -> int:
    master_id, src_dir, bg_code = sys.argv[1], Path(sys.argv[2]), sys.argv[3]
    master = {
        (r["book_id"], r["chapter"], r["verse"]): r["text"]
        for r in load_master(master_id)
    }
    compared = exact = normalized = edition = 0
    diffs: list[tuple] = []
    for cache in sorted(src_dir.glob(f"{bg_code}-*.json")):
        book_id = int(cache.stem.split("-")[-1])
        data = json.loads(cache.read_text(encoding="utf-8"))
        for ch, verses in data.items():
            for v, src_text in verses.items():
                if v.startswith("_"):
                    continue
                ref = (book_id, int(ch), int(v))
                m = master.get(ref, "")
                if not m.strip():
                    continue  # solo versículos EXISTENTES: es la huella
                compared += 1
                if m == src_text:
                    exact += 1
                if norm(m) == norm(src_text):
                    normalized += 1
                if ortho(norm(m)) == ortho(norm(src_text)):
                    edition += 1
                elif len(diffs) < 6:
                    diffs.append((ref, m, src_text))
    if compared == 0:
        print("Sin versículos comparables (¿cache vacía o sin solape?).")
        return 1
    print(f"{master_id} vs {bg_code}: comparados {compared} versículos existentes")
    print(f"  coincidencia exacta:      {exact} ({100.0 * exact / compared:.1f}%)")
    print(f"  coincidencia normalizada: {normalized} ({100.0 * normalized / compared:.1f}%)")
    print(f"  coincidencia de EDICIÓN (con ortografía moderna): "
          f"{edition} ({100.0 * edition / compared:.1f}%)")
    for ref, m, s in diffs:
        print(f"  ≠ {ref}:\n    maestro: {m[:110]!r}\n    fuente:  {s[:110]!r}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
