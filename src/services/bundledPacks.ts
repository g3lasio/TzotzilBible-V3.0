/**
 * bundledPacks — Paquetes SQLite de versiones INCLUIDOS en la app (7.1.4).
 *
 * Hasta 7.1.3 las versiones extra se descargaban de un servidor y las
 * descargas fallaban en el dispositivo del dueño. Decisión del dueño
 * (15-dic-2026): empaquetar TODO — los .db generados por
 * scripts/data/build_data.py viajan como assets dentro de la app y la
 * «instalación» de una versión es copiar el asset al directorio de
 * SQLite e importarlo con el ATTACH de siempre (DatabaseService).
 * Nada se descarga; la Biblia completa funciona sin red.
 *
 * Los require() son estáticos a propósito: Metro solo empaqueta assets
 * referenciados literalmente.
 */

export const BUNDLED_PACK_MODULES: Record<string, number> = {
  nvi: require('../../assets/server-packs/nvi.db'),
  dhh: require('../../assets/server-packs/dhh.db'),
  tla: require('../../assets/server-packs/tla.db'),
  lbla: require('../../assets/server-packs/lbla.db'),
  nbla: require('../../assets/server-packs/nbla.db'),
  ntv: require('../../assets/server-packs/ntv.db'),
  rva2015: require('../../assets/server-packs/rva2015.db'),
  rvc: require('../../assets/server-packs/rvc.db'),
  tlai: require('../../assets/server-packs/tlai.db'),
  vbl: require('../../assets/server-packs/vbl.db'),
  bes: require('../../assets/server-packs/bes.db'),
  pddpt: require('../../assets/server-packs/pddpt.db'),
  nkjv: require('../../assets/server-packs/nkjv.db'),
};

export const BUNDLED_DEUTERO_MODULES: Record<string, number> = {
  dhh: require('../../assets/server-packs/dhh-deutero.db'),
  tla: require('../../assets/server-packs/tla-deutero.db'),
};
