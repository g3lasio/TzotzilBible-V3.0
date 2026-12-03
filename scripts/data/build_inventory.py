#!/usr/bin/env python3
"""
build_inventory.py — Genera data/masters/expected_inventory.json:
el INVENTARIO ESPERADO PROPIO de cada versión (corrección de fidelidad,
bloque A; metodología §F de la revisión de fidelidad).

Por versión declara:
  - omissions:    versículos que SU edición no incluye (diseño de su
                  texto base). Deben estar vacíos: si tuvieran texto,
                  sería texto agregado incoherente con la edición.
  - versification: slot vacío cuya contenido vive en el versículo
                  anfitrión indicado (numeración/fusión de su edición).
  - known_gaps:   pérdidas reales de la copia SIN fuente pública de la
                  misma edición (documentadas; la versión no puede
                  anunciarse completa mientras las tenga).
  - missing_books: libros enteros ausentes (solo versiones detenidas).

Las listas de omisiones/versificación salen de la revisión de fidelidad
(3-dic-2026) y de la evidencia de los rellenos (p. ej. DHH omite en los
Evangelios exactamente los 11 del texto crítico que BibleGateway tampoco
trae). known_gaps de BES y PDDPT se derivan del estado actual: todo
vacío no explicado por omisión/versificación es pérdida conocida.

Uso: python3 scripts/data/build_inventory.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from versions_map import VERSIONS, MASTERS_DIR, load_master  # noqa: E402

# Los 16 versículos que el texto crítico (NA/UBS) no incluye y el TR sí.
CRIT16 = [
    (40, 17, 21), (40, 18, 11), (40, 23, 14),
    (41, 7, 16), (41, 9, 44), (41, 9, 46), (41, 11, 26), (41, 15, 28),
    (42, 17, 36), (42, 23, 17), (43, 5, 4),
    (44, 8, 37), (44, 15, 34), (44, 24, 7), (44, 28, 29), (45, 16, 24),
]
# Pasajes que la PDT imprime entre corchetes como secundarios (su copia
# digital los perdió dejando «]]»; hoy son omisión visible en la app).
PDT_BRACKET = [
    (40, 16, 3), (40, 17, 21), (40, 18, 11), (40, 21, 44), (40, 23, 14),
    (41, 7, 16), (41, 9, 44), (41, 9, 46), (41, 11, 26), (41, 15, 28),
    (41, 16, 9), (42, 17, 36), (42, 22, 43), (42, 23, 17), (43, 5, 4),
    (44, 8, 37), (44, 15, 34), (44, 24, 7), (44, 28, 29), (45, 16, 24),
]
SAL_47_10 = ((19, 47, 10), (19, 47, 9))       # Sal 47 tiene 9 vv. en su numeración
APOC_12_18 = ((66, 12, 18), (66, 13, 1))      # la frase abre 13:1
JN3_1_15 = ((64, 1, 15), (64, 1, 14))         # 3 Juan cierra en el 14 fusionado
HCH_19_41 = ((44, 19, 41), (44, 19, 40))      # el despido cierra el 40
COR2_13_14 = ((47, 13, 14), (47, 13, 13))     # la bendición se numera 13:13

DECLARED: dict[str, dict] = {
    "tzotzil": {},
    "rv1960": {"versification": [APOC_12_18]},
    "nvi": {"omissions": CRIT16, "versification": [SAL_47_10, APOC_12_18]},
    "ntv": {"omissions": CRIT16, "versification": [SAL_47_10]},
    "lbla": {"versification": [SAL_47_10, APOC_12_18]},
    "nbla": {"versification": [SAL_47_10, APOC_12_18]},
    # DHH omite los 16 del texto crítico (verificado en el relleno: los 11
    # de los Evangelios tampoco existen en su edición de BibleGateway).
    "dhh": {"omissions": CRIT16, "versification": [HCH_19_41, COR2_13_14]},
    # TLA/TLAI traen los 16 como texto (base distinta); solo versificación.
    "tla": {"versification": [HCH_19_41, COR2_13_14]},
    "tlai": {"versification": [HCH_19_41, COR2_13_14]},
    "rva2015": {
        # Los 16 menos Lc 17:36: en su copia digital el contenido del 35
        # vive en el slot 36 y el vacío quedó en el 35 (ver versification).
        "omissions": [r for r in CRIT16 if r != (42, 17, 36)],
        "versification": [
            ((12, 14, 23), (12, 14, 22)),   # 2 Reyes 14:23 fusionado en el 22
            ((15, 1, 2), (15, 1, 1)),       # Esdras 1:2 fusionado en el 1
            ((18, 39, 20), (18, 39, 19)),   # Job 39:20 fusionado en el 19
            ((42, 17, 35), (42, 17, 36)),   # su copia trae el 35 en el slot 36
        ],
        "known_gaps": [(19, 71, 1), (19, 134, 1)],
    },
    "rvc": {"versification": [APOC_12_18]},
    "vbl": {"omissions": CRIT16,
            "versification": [SAL_47_10, JN3_1_15, APOC_12_18]},
    "bes": {"versification": [SAL_47_10, JN3_1_15, APOC_12_18]},
    "nkjv": {"versification": [SAL_47_10, JN3_1_15, APOC_12_18]},
    "pddpt": {
        "omissions": PDT_BRACKET,
        "versification": [COR2_13_14],
        "missing_books": [19, 20, 21, 22, 25],
    },
}

# Versiones detenidas: sin fuente pública de su misma edición para sus
# pérdidas (PDDPT: BG y bolls traen OTRA edición de la PDT, 0% de
# coincidencia; BES: sin canal público localizado).
HELD = {"pddpt", "bes"}


def main() -> int:
    skeleton = {
        (r["book_id"], r["chapter"], r["verse"]) for r in load_master("tzotzil")
    }
    inventory: dict[str, dict] = {}
    for vid in VERSIONS:
        rows = load_master(vid)
        texts = {
            (r["book_id"], r["chapter"], r["verse"]): r["text"] for r in rows
        }
        decl = DECLARED.get(vid, {})
        omissions = [tuple(r) for r in decl.get("omissions", [])]
        versification = [
            (tuple(a), tuple(h)) for a, h in decl.get("versification", [])
        ]
        explained = set(omissions) | {a for a, _ in versification}
        known_gaps = [tuple(r) for r in decl.get("known_gaps", [])]
        if vid in HELD:
            derived = sorted(
                ref for ref in skeleton
                if not texts.get(ref, "").strip()
                and ref not in explained
                and ref not in known_gaps
            )
            known_gaps = sorted(set(known_gaps) | set(derived))
        inventory[vid] = {
            "omissions": [list(r) for r in omissions],
            "versification": [
                {"ref": list(a), "host": list(h)} for a, h in versification
            ],
            "known_gaps": [list(r) for r in known_gaps],
            "missing_books": decl.get("missing_books", []),
            "held": vid in HELD,
        }
        print(f"{vid}: omisiones {len(omissions)}, versificación "
              f"{len(versification)}, huecos conocidos {len(known_gaps)}, "
              f"libros ausentes {decl.get('missing_books', [])}")
    out = MASTERS_DIR / "expected_inventory.json"
    out.write_text(json.dumps(inventory, ensure_ascii=False, indent=1),
                   encoding="utf-8")
    print(f"\nManifiesto escrito: {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
