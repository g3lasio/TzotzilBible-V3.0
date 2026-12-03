#!/usr/bin/env python3
"""
validate_data.py — PUERTA DE COBERTURA v2 (corrección de fidelidad).

La v1 medía a todas las versiones contra UN inventario universal con una
lista única de 18 omisiones: castigaba omisiones legítimas de cada
edición y no detectaba texto agregado incoherente. La v2 mide a cada
versión contra SU inventario esperado propio
(data/masters/expected_inventory.json, generado por build_inventory.py
desde la revisión de fidelidad):

  1. Codificación: «Ã» o U+FFFD en cualquier texto = falla.
  2. Residuo = vacío: ningún slot puede contener «texto» sin letras
     (puntuación suelta, «]]») ni placeholders conocidos.
  3. Vacío explicado: todo slot vacío debe estar declarado como omisión
     de diseño, diferencia de versificación o hueco conocido de ESA
     versión. Un vacío nuevo (regresión) = falla.
  4. Omisión verdadera: un slot declarado omisión de diseño NO puede
     tener texto — sería texto agregado que la edición no incluyó.
  5. Versificación con contenido: el versículo anfitrión de cada
     diferencia declarada debe traer texto (la fusión es real).
  6. Ningún libro completo vacío salvo los declarados en missing_books
     de una versión detenida.
  7. Cobertura contra el inventario PROPIO: presentes / (total −
     omisiones − versificación). Los huecos conocidos se reportan y la
     versión no puede anunciarse completa, pero no bloquean el release
     de las demás (versiones detenidas: pddpt y bes).

Uso:  python3 scripts/data/validate_data.py
Sale con código 1 si algo falla; 0 si todo pasa.
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from versions_map import VERSIONS, MASTERS_DIR, load_master  # noqa: E402

LETTER = re.compile(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]")
PLACEHOLDERS = {("rv1960", 66, 12, 18)}


def main() -> int:
    inventory = json.loads(
        (MASTERS_DIR / "expected_inventory.json").read_text(encoding="utf-8")
    )
    masters: dict[str, dict[tuple, str]] = {}
    for vid in VERSIONS:
        masters[vid] = {
            (r["book_id"], r["chapter"], r["verse"]): (r.get("text") or "")
            for r in load_master(vid)
        }
    skeleton = set(masters["tzotzil"].keys())
    total = len(skeleton)
    print(f"Esqueleto canónico: {total} versículos · puerta v2 "
          f"(inventario propio por versión)")

    failures: list[str] = []
    print(f"\n{'Versión':<10} {'Presentes':>10} {'Cob. propia':>12}  Estado")
    for vid, texts in masters.items():
        inv = inventory[vid]
        omissions = {tuple(r) for r in inv["omissions"]}
        versification = {
            tuple(v["ref"]): tuple(v["host"]) for v in inv["versification"]
        }
        known_gaps = {tuple(r) for r in inv["known_gaps"]}
        missing_books = set(inv["missing_books"])
        held = inv["held"]

        # 1 · Codificación
        for ref, text in texts.items():
            if "Ã" in text or "�" in text:
                failures.append(f"CODIFICACIÓN: {vid} {ref}: {text[:60]!r}")
            # 2 · Residuo = vacío
            if text.strip() and (not LETTER.search(text)
                                 or (vid, *ref) in PLACEHOLDERS):
                failures.append(f"RESIDUO: {vid} {ref} contiene {text[:40]!r} "
                                f"(no es texto de la edición)")

        empties = {ref for ref in skeleton if not texts.get(ref, "").strip()}
        explained = omissions | set(versification) | known_gaps
        # 3 · Vacío explicado
        for ref in sorted(empties - explained):
            failures.append(
                f"VACÍO SIN EXPLICAR: {vid} {ref} no está en su inventario "
                f"(¿regresión o pérdida nueva?)")
        # 4 · Omisión verdadera
        for ref in sorted(omissions & (skeleton - empties)):
            failures.append(
                f"TEXTO AGREGADO: {vid} {ref} está declarado omisión de su "
                f"edición pero trae texto")
        # 5 · Versificación con contenido en el anfitrión
        for ref, host in versification.items():
            if ref in empties and not texts.get(host, "").strip():
                failures.append(
                    f"VERSIFICACIÓN SIN CONTENIDO: {vid} {ref} vacío y su "
                    f"anfitrión {host} también")
        # 6 · Libros completos vacíos
        for book_id in range(1, 67):
            book_refs = [r for r in skeleton if r[0] == book_id]
            if book_refs and all(r in empties for r in book_refs):
                if book_id not in missing_books:
                    failures.append(f"LIBRO AUSENTE: {vid} libro {book_id} "
                                    f"sin declarar en missing_books")

        present = total - len(empties)
        denom = total - len(omissions) - len(versification)
        # Cobertura propia: presentes sobre el inventario que la edición
        # SÍ promete (sin omisiones ni diferencias de versificación).
        real_present = sum(
            1 for ref in skeleton
            if ref not in omissions and ref not in versification
            and texts.get(ref, "").strip()
        )
        own_cov = 100.0 * real_present / denom if denom else 100.0
        if held:
            state = f"⏸ DETENIDA ({len(known_gaps)} huecos conocidos)"
        elif known_gaps:
            state = f"⚠ {len(known_gaps)} huecos conocidos"
        else:
            state = "✔ completa según su edición"
        print(f"{vid:<10} {present:>10} {own_cov:>11.2f}%  {state}")

    print()
    if failures:
        print("❌ PUERTA v2 FALLIDA — el release NO puede salir:")
        for f in failures:
            print(f"  - {f}")
        return 1
    print("✅ PUERTA v2 OK: cada versión coincide con SU edición declarada.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
