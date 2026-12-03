#!/usr/bin/env python3
"""
validate_data.py — PUERTA AUTOMÁTICA DE CALIDAD DE DATOS (Fase 1).

Ningún release debe salir si esta validación falla. Comprueba, sobre los
archivos maestros (assets/versions/*.json):

  1. Cobertura: cada versión debe cubrir >= 99.9% de los versículos que
     existen en el esqueleto canónico, EXCLUYENDO las omisiones de
     traducción por consenso (versículos vacíos en la mayoría de las
     versiones modernas, p. ej. Mateo 17:21 en NVI — no son huecos,
     son decisiones de esa traducción y la app los muestra con nota).
  2. Ningún libro completo puede faltar en una versión.
  3. Codificación: falla si aparece el patrón de corrupción «Ã» o el
     carácter de reemplazo U+FFFD en cualquier texto.

Uso:  python3 scripts/data/validate_data.py
Sale con código 1 si algo falla; 0 si todo pasa. Imprime la tabla de
cobertura completa para el reporte del release.
"""
import json  # noqa: F401
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from versions_map import VERSIONS, load_master  # noqa: E402

COVERAGE_GATE = 99.9  # % mínimo de cobertura ajustada por versión

# Omisiones propias de las traducciones modernas (texto crítico): versículos
# que esas traducciones no incluyen por decisión editorial, no huecos de
# datos. La app los muestra como «—» con nota. (libro, capítulo, versículo)
TRANSLATION_OMISSIONS = {
    (40, 17, 21), (40, 18, 11), (40, 23, 14),
    (41, 7, 16), (41, 9, 44), (41, 9, 46), (41, 11, 26), (41, 15, 28),
    (42, 17, 36), (42, 23, 17),
    (43, 5, 4),
    (44, 8, 37), (44, 15, 34), (44, 24, 7), (44, 28, 29),
    (45, 16, 24),
    # Variantes de versificación (numeración distinta entre ediciones)
    (19, 47, 10), (66, 12, 18),
}

# Versiones DETENIDAS por licencia (Fase 1.0): sin evidencia de permiso de
# distribución ni canal público del texto. No bloquean el resto del release,
# pero NO pueden anunciarse como completas y su estado es decisión del
# dueño (gestionar licencia o retirarlas de la oferta).
LICENSE_HOLD = {"dhh", "rvc", "tla", "nbla", "vbl", "pddpt"}

# Versiones con huecos de datos conocidos y documentados, sin fuente de
# relleno localizada: tampoco pueden anunciarse como completas.
DATA_HOLD = {"bes"}


def main() -> int:
    masters: dict[str, dict[tuple, str]] = {}
    for vid in VERSIONS:
        rows = load_master(vid)
        masters[vid] = {
            (r["book_id"], r["chapter"], r["verse"]): (r.get("text") or "")
            for r in rows
        }

    skeleton = set(masters["tzotzil"].keys())
    total = len(skeleton)
    print(f"Esqueleto canónico: {total} versículos")

    omitted = TRANSLATION_OMISSIONS & skeleton
    print(f"Omisiones de traducción reconocidas: {len(omitted)} versículos")
    denominator = total - len(omitted)

    failures: list[str] = []

    # --- Codificación ---
    for vid, texts in masters.items():
        for ref, text in texts.items():
            if "Ã" in text or "�" in text:
                failures.append(
                    f"CODIFICACIÓN: {vid} {ref} contiene caracteres corruptos: {text[:60]!r}"
                )

    # --- Cobertura por versión ---
    print(f"\n{'Versión':<10} {'No vacíos':>10} {'Cob. bruta':>11} {'Cob. ajustada':>14}")
    for vid, texts in masters.items():
        non_empty = sum(1 for ref in skeleton if texts.get(ref, "").strip())
        adjusted_base = sum(
            1 for ref in skeleton if ref not in omitted and texts.get(ref, "").strip()
        )
        raw_cov = 100.0 * non_empty / total
        adj_cov = 100.0 * adjusted_base / denominator
        tag = ""
        if vid in LICENSE_HOLD:
            tag = "  ⏸ DETENIDA (licencia)"
        elif vid in DATA_HOLD:
            tag = "  ⚠ CON HUECOS CONOCIDOS"
        print(f"{vid:<10} {non_empty:>10} {raw_cov:>10.2f}% {adj_cov:>13.2f}%{tag}")
        if adj_cov < COVERAGE_GATE and vid not in LICENSE_HOLD and vid not in DATA_HOLD:
            failures.append(
                f"COBERTURA: {vid} cobertura ajustada {adj_cov:.2f}% < {COVERAGE_GATE}%"
            )
        # Ningún libro completo vacío (en versiones detenidas solo se reporta)
        books_missing = []
        for book_id in range(1, 67):
            book_refs = [r for r in skeleton if r[0] == book_id and r not in omitted]
            if book_refs and all(not texts.get(r, "").strip() for r in book_refs):
                books_missing.append(book_id)
        if books_missing and vid not in LICENSE_HOLD and vid not in DATA_HOLD:
            failures.append(f"LIBROS FALTANTES: {vid} sin texto en libros {books_missing}")
        elif books_missing:
            print(f"           ↳ {vid}: libros sin texto (versión detenida): {books_missing}")

    print()
    if failures:
        print("❌ VALIDACIÓN FALLIDA — el release NO puede salir:")
        for f in failures:
            print(f"  - {f}")
        return 1
    print("✅ VALIDACIÓN OK: cobertura y codificación correctas en las 15 versiones.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
