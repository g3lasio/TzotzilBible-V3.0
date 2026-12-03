/**
 * bibleVersions.ts — Catálogo de versiones (Fase 1, datos verificados).
 *
 * Coberturas = salida de la puerta de validación
 * (scripts/data/validate_data.py, ajustadas por omisiones propias de
 * cada traducción). Incluidas en la app: SOLO tzotzil + RV1960.
 * Todas las demás se descargan como paquetes (VersionManager).
 *
 * `licenseHold`: versiones detenidas en la verificación de licencias
 * (Fase 1.0) — sin evidencia de permiso de distribución. Se ofrecen con
 * su cobertura real a la vista; NO se anuncian como completas.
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
};

export const TZOTZIL_VERSION: BibleVersion = {
  id: 'tzotzil',
  name: 'Tzotzil',
  shortName: 'TZO',
  language: 'tzotzil',
  color: '#9a6a1f',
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
    color: '#9a6a1f',
    textField: 'text_spanish_rv1960',
    isAvailable: true,
    isSearchable: true,
    coverage: 100,
    isBundled: true,
    isDownloadable: false,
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
    isBundled: false,
    isDownloadable: true,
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
    isBundled: false,
    isDownloadable: true,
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
    isBundled: false,
    isDownloadable: true,
    downloadSizeMB: 5.4,
    dataNote: 'Cantares y Hechos completados desde el texto público de la misma traducción.',
  },
  {
    id: 'rva2015',
    name: 'Reina Valera Actualizada 2015',
    shortName: 'RVA2015',
    language: 'es',
    color: '#27ae60',
    textField: 'text_spanish_rva2015',
    isAvailable: true,
    coverage: 99.98,
    isBundled: false,
    isDownloadable: true,
    downloadSizeMB: 5.0,
  },
  {
    id: 'tlai',
    name: 'Traducción Lenguaje Actual Interconfesional',
    shortName: 'TLAI',
    language: 'es',
    color: '#b8860b',
    textField: 'text_spanish_tlai',
    isAvailable: true,
    coverage: 99.99,
    isBundled: false,
    isDownloadable: true,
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
    isBundled: false,
    isDownloadable: true,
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
    isBundled: false,
    isDownloadable: true,
    downloadSizeMB: 5.0,
  },

  // === DETENIDAS POR LICENCIA (cobertura real, sin anunciar completas) ===
  {
    id: 'dhh',
    name: 'Dios Habla Hoy',
    shortName: 'DHH',
    language: 'es',
    color: '#e67e22',
    textField: 'text_spanish_dhh',
    isAvailable: true,
    coverage: 79.96,
    isBundled: false,
    isDownloadable: true,
    downloadSizeMB: 4.3,
    licenseHold: true,
    dataNote: 'Incompleta: faltan Salmos y los Evangelios. Licencia por confirmar.',
  },
  {
    id: 'tla',
    name: 'Traducción en Lenguaje Actual',
    shortName: 'TLA',
    language: 'es',
    color: '#1abc9c',
    textField: 'text_spanish_tla',
    isAvailable: true,
    coverage: 92.08,
    isBundled: false,
    isDownloadable: true,
    downloadSizeMB: 7.2,
    licenseHold: true,
    dataNote: 'Incompleta: falta el libro de Salmos. Licencia por confirmar.',
  },
  {
    id: 'nbla',
    name: 'Nueva Biblia de las Américas',
    shortName: 'NBLA',
    language: 'es',
    color: '#6c3483',
    textField: 'text_spanish_nbla',
    isAvailable: true,
    coverage: 92.08,
    isBundled: false,
    isDownloadable: true,
    downloadSizeMB: 4.7,
    licenseHold: true,
    dataNote: 'Incompleta: falta el libro de Salmos. Licencia por confirmar.',
  },
  {
    id: 'rvc',
    name: 'Reina Valera Contemporánea',
    shortName: 'RVC',
    language: 'es',
    color: '#16a085',
    textField: 'text_spanish_rvc',
    isAvailable: true,
    coverage: 87.88,
    isBundled: false,
    isDownloadable: true,
    downloadSizeMB: 4.5,
    licenseHold: true,
    dataNote: 'Incompleta: faltan los Evangelios. Licencia por confirmar.',
  },
  {
    id: 'vbl',
    name: 'Versión Biblia Libre',
    shortName: 'VBL',
    language: 'es',
    color: '#d35400',
    textField: 'text_spanish_vbl',
    isAvailable: true,
    coverage: 89.22,
    isBundled: false,
    isDownloadable: true,
    downloadSizeMB: 4.8,
    licenseHold: true,
    dataNote: 'Incompleta: faltan Salmos y Lamentaciones. Licencia por confirmar.',
  },
  {
    id: 'pddpt',
    name: 'Palabra de Dios para Todos',
    shortName: 'PDDPT',
    language: 'es',
    color: '#c0392b',
    textField: 'text_spanish_pddpt',
    isAvailable: true,
    coverage: 81.48,
    isBundled: false,
    isDownloadable: true,
    downloadSizeMB: 4.0,
    licenseHold: true,
    dataNote: 'Incompleta: faltan Salmos, Proverbios, Eclesiastés, Cantares y Lamentaciones. Licencia por confirmar.',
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
