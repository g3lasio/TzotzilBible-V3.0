/**
 * bibleVersions.ts — Catálogo de versiones (Fase 1, datos verificados).
 *
 * Coberturas = salida de la puerta de validación
 * (scripts/data/validate_data.py, ajustadas por omisiones propias de
 * cada traducción). TODAS las versiones viajan incluidas DENTRO de
 * bible.db con su texto completo según su edición (decisión del
 * dueño: 15-dic-2026 empaquetar todo; 17-dic-2026 eliminar también la
 * importación del primer arranque — la base nace completa en tiempo
 * de construcción y la app solo la abre). No existe ninguna descarga
 * ni preparación en el teléfono.
 *
 * `licenseHold`: versiones detenidas (Fase 1.0 por licencias; tras la
 * corrección de fidelidad de dic-2026, PDDPT y BES quedan detenidas por
 * DATOS: no existe fuente pública verificada de su misma edición).
 * Se ofrecen con su cobertura real a la vista; NO se anuncian completas.
 *
 * Corrección de fidelidad (dic-2026): DHH, RVC, NBLA, TLA y VBL se
 * completaron desde fuentes públicas DE SU MISMA EDICIÓN (huella de
 * edición verificada antes de rellenar; detalle en
 * scripts/data/expected_inventory.json y el reporte de la corrección).
 * `hasDeuterocanon`: la edición de la versión incluye deuterocanónicos,
 * disponibles en las tablas deutero_* de la misma bible.db (bloque E).
 */
export type BibleVersion = {
  id: string;
  name: string;
  shortName: string;
  language: string;
  color: string;
  textField: string;
  isAvailable: boolean;
  isPrimary?: boolean;
  isSearchable?: boolean;
  coverage?: number;
  isBundled?: boolean;
  isDownloadable?: boolean;
  downloadSizeMB?: number;
  licenseHold?: boolean;
  dataNote?: string;
  hasDeuterocanon?: boolean;
  deuteroSizeMB?: number;
};

export const TZOTZIL_VERSION: BibleVersion = {
  id: 'tzotzil',
  name: 'Tzotzil',
  shortName: 'TZO',
  language: 'tzotzil',
  color: '#00a35c',
  textField: 'text_tzotzil',
  isAvailable: true,
  isPrimary: true,
  isSearchable: true,
  coverage: 100,
  isBundled: true,
  isDownloadable: false,
};

export const SECONDARY_VERSIONS: BibleVersion[] = [
  // === INCLUIDA ===
  {
    id: 'rv1960',
    name: 'Reina-Valera 1960',
    shortName: 'RV1960',
    language: 'es',
    color: '#1e7a46',
    textField: 'text_spanish_rv1960',
    isAvailable: true,
    isSearchable: true,
    coverage: 100,
    isBundled: true,
    isDownloadable: false,
    dataNote: 'Completa según su edición: Apocalipsis 12:18 no existe en la RV1960 (la numeración salta de 12:17 a 13:1) y se muestra como omisión.',
  },

  // === DESCARGABLES COMPLETAS (verificadas por la puerta) ===
  {
    id: 'nvi',
    name: 'Nueva Versión Internacional',
    shortName: 'NVI',
    language: 'es',
    color: '#7d5ba6',
    textField: 'text_spanish_nvi',
    isAvailable: true,
    coverage: 100,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 5.0,
  },
  {
    id: 'lbla',
    name: 'La Biblia de las Américas',
    shortName: 'LBLA',
    language: 'es',
    color: '#8e44ad',
    textField: 'text_spanish_lbla',
    isAvailable: true,
    coverage: 100,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 5.0,
    dataNote: 'Salmos completado desde el texto público de la misma traducción.',
  },
  {
    id: 'ntv',
    name: 'Nueva Traducción Viviente',
    shortName: 'NTV',
    language: 'es',
    color: '#4a7c59',
    textField: 'text_spanish_ntv',
    isAvailable: true,
    coverage: 100,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 5.4,
    dataNote: 'Cantares y Hechos realineados a una sola impresión de la NTV (la de BibleGateway, la misma que domina en el resto del texto).',
  },
  {
    id: 'rva2015',
    name: 'Reina Valera Actualizada 2015',
    shortName: 'RVA2015',
    language: 'es',
    color: '#27ae60',
    textField: 'text_spanish_rva2015',
    isAvailable: true,
    coverage: 99.93,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 5.0,
    dataNote: 'Casi completa: quedan 2 huecos conocidos (Salmos 71:1 y 134:1) sin fuente verificada de su edición.',
  },
  {
    id: 'tlai',
    name: 'Traducción Lenguaje Actual Interconfesional',
    shortName: 'TLAI',
    language: 'es',
    color: '#b03a6b',
    textField: 'text_spanish_tlai',
    isAvailable: true,
    coverage: 99.99,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 7.5,
  },
  {
    id: 'bes',
    name: 'Biblia en Español Sencillo',
    shortName: 'BES',
    language: 'es',
    color: '#c0564a',
    textField: 'text_spanish_bes',
    isAvailable: true,
    coverage: 99.85,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 5.2,
    dataNote: 'Tiene 49 versículos con huecos conocidos de su fuente digital.',
  },
  {
    id: 'nkjv',
    name: 'New King James Version',
    shortName: 'NKJV',
    language: 'en',
    color: '#4a6fa5',
    textField: 'text_english_nkjv',
    isAvailable: true,
    coverage: 100,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 5.0,
  },

  // === COMPLETADAS EN LA CORRECCIÓN DE FIDELIDAD (dic-2026) ===
  // Rellenos desde fuentes públicas de la MISMA edición, con huella
  // verificada; cada una queda completa según SU edición.
  {
    id: 'dhh',
    name: 'Dios Habla Hoy',
    shortName: 'DHH',
    language: 'es',
    color: '#e67e22',
    textField: 'text_spanish_dhh',
    isAvailable: true,
    coverage: 99.94,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 4.9,
    dataNote: 'Completa según su edición: Salmos y Evangelios completados desde la misma edición (texto público). Los 16 versículos del texto crítico que la DHH no imprime se muestran como omisión. Su edición con deuterocanónicos está disponible como módulo aparte.',
    hasDeuterocanon: true,
    deuteroSizeMB: 0.8,
  },
  {
    id: 'tla',
    name: 'Traducción en Lenguaje Actual',
    shortName: 'TLA',
    language: 'es',
    color: '#1abc9c',
    textField: 'text_spanish_tla',
    isAvailable: true,
    coverage: 99.99,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 7.2,
    dataNote: 'Completa según su edición: Salmos completado desde la misma edición (texto público). Su edición con deuterocanónicos está disponible como módulo aparte.',
    hasDeuterocanon: true,
    deuteroSizeMB: 0.9,
  },
  {
    id: 'nbla',
    name: 'Nueva Biblia de las Américas',
    shortName: 'NBLA',
    language: 'es',
    color: '#6c3483',
    textField: 'text_spanish_nbla',
    isAvailable: true,
    coverage: 99.99,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 4.8,
    dataNote: 'Completa según su edición: Salmos completado desde la misma edición (texto público).',
  },
  {
    id: 'rvc',
    name: 'Reina Valera Contemporánea',
    shortName: 'RVC',
    language: 'es',
    color: '#16a085',
    textField: 'text_spanish_rvc',
    isAvailable: true,
    coverage: 100,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 4.8,
    dataNote: 'Completa según su edición: los Evangelios se completaron desde la misma edición (texto público). La RVC sí incluye versículos que otras versiones modernas omiten.',
  },
  {
    id: 'vbl',
    name: 'Versión Biblia Libre',
    shortName: 'VBL',
    language: 'es',
    color: '#d35400',
    textField: 'text_spanish_vbl',
    isAvailable: true,
    coverage: 99.94,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 5.0,
    dataNote: 'Completa según su edición: Salmos, Lamentaciones y los huecos dispersos se completaron desde el texto público de la misma edición (VPL). Texto © Free Bible Ministry (Jonathan Gallagher), distribuido bajo licencia Creative Commons Atribución-CompartirIgual 4.0 Internacional (CC BY-SA 4.0).',
  },

  // === DETENIDA POR DATOS (cobertura real, sin anunciar completa) ===
  {
    id: 'pddpt',
    name: 'Palabra de Dios para Todos',
    shortName: 'PDDPT',
    language: 'es',
    color: '#c0392b',
    textField: 'text_spanish_pddpt',
    isAvailable: true,
    coverage: 81.48,
    isBundled: true,
    isDownloadable: false,
    downloadSizeMB: 4.0,
    licenseHold: true,
    dataNote: 'Incompleta y detenida: faltan Salmos, Proverbios, Eclesiastés, Cantares y Lamentaciones, y hay huecos en muchos otros libros. Las fuentes públicas disponibles traen OTRA edición de la PDT (la huella no coincide), así que no se rellenó para no mezclar ediciones.',
  },
];

export const BIBLE_VERSIONS: BibleVersion[] = [
  TZOTZIL_VERSION,
  ...SECONDARY_VERSIONS,
];

export const getVersionById = (id: string): BibleVersion | undefined => {
  return BIBLE_VERSIONS.find(v => v.id === id);
};

export const getActiveVersions = (activeIds: Set<string>): BibleVersion[] => {
  return BIBLE_VERSIONS.filter(v => activeIds.has(v.id));
};

export const getAvailableSecondaryVersions = (): BibleVersion[] => {
  return SECONDARY_VERSIONS.filter(v => v.isAvailable);
};

export const getSearchableVersions = (): BibleVersion[] => {
  return BIBLE_VERSIONS.filter(v => v.isSearchable);
};

export const getBundledVersions = (): BibleVersion[] => {
  return BIBLE_VERSIONS.filter(v => v.isBundled);
};

export const getDownloadableVersions = (): BibleVersion[] => {
  return SECONDARY_VERSIONS.filter(v => v.isDownloadable);
};
