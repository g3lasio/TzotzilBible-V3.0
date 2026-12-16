/**
 * expectedVersions — Conteos ESPERADOS por versión (7.1.5).
 *
 * Fuente: assets/data-manifest.json (campo `versions.<id>.verses`),
 * generado por el pipeline de datos y verificado contra los paquetes
 * reales en assets/server-packs/*.db (cada pack trae exactamente este
 * número de filas en pack_verses) y contra bible.db para tzotzil/RV1960.
 *
 * Este mapa es la vara de medir de VersionManager: una versión solo se
 * considera LISTA cuando el conteo REAL de su columna en `verses`
 * (DatabaseService.getVersionVerseCounts) alcanza este número. La
 * cobertura real de cada traducción ya está reflejada aquí (p. ej.
 * PDDPT trae 25,327 versículos por su edición, no 31,105).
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
