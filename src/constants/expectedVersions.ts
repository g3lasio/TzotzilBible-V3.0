/**
 * expectedVersions — Conteos ESPERADOS por versión.
 *
 * Fuente: assets/data-manifest.json (campo `versions.<id>.verses`),
 * generado por el pipeline de datos desde los JSON maestros. Es la
 * cifra que la app muestra como conteo de cada versión y la vara de
 * scripts/data/verify_bundled_db.py, que comprueba ANTES de compilar
 * que la bible.db empaquetada trae exactamente estos versículos por
 * columna — las 15 versiones completas según su edición (p. ej. PDDPT
 * trae 25,327 versículos por su edición, no 31,105). En el teléfono
 * nadie compara ni repara nada: la base nace verificada.
 */
export const EXPECTED_VERSES: Record<string, number> = {
  tzotzil: 31105,
  rv1960: 31104,
  nvi: 31087,
  dhh: 31087,
  tla: 31103,
  lbla: 31103,
  nbla: 31103,
  ntv: 31088,
  rva2015: 31084,
  rvc: 31104,
  tlai: 31103,
  vbl: 31086,
  bes: 31056,
  pddpt: 25327,
  nkjv: 31102,
};

export function expectedVersesFor(versionId: string): number {
  return EXPECTED_VERSES[versionId] ?? 0;
}
