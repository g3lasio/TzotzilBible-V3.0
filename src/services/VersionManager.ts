/**
 * VersionManager — Catálogo de versiones INCLUIDAS en la app.
 *
 * TODO INCLUIDO (decisión del dueño, 17-dic-2026): la base bible.db
 * nace completa en tiempo de construcción con las 15 versiones del
 * catálogo — texto entero según cada edición, verificado por
 * scripts/data/verify_bundled_db.py antes de compilar. En el teléfono
 * NO existe ningún proceso de preparación, importación, descarga ni
 * reparación: este servicio ya solo sabe LEER el catálogo y medir los
 * conteos reales en la base para mostrarlos («Lista ✓ 31,087»).
 *
 * Historia (por qué esto es tan chico ahora): hasta 7.1.6 las
 * versiones extra viajaban como paquetes .db que el primer arranque
 * importaba a bible.db con ATTACH y una transacción por versión. En
 * el teléfono del dueño la reconciliación nunca convergió (versiones
 * a medias heredadas del importador por páginas de ≤7.1.4 e
 * importaciones declaradas fallidas en 7.1.6), así que el dueño
 * ordenó eliminar el concepto: todo incluido desde la instalación.
 *
 * En web no hay base local: la vista web usa el backend
 * (WebBibleService) y este servicio reporta el catálogo sin conteos.
 */

import { Platform } from 'react-native';
import { databaseService } from './DatabaseService';
import { SECONDARY_VERSIONS } from '../constants/bibleVersions';
import { EXPECTED_VERSES, expectedVersesFor } from '../constants/expectedVersions';

export interface VersionInfo {
  id: string;
  name: string;
  language: string;
  verses_count: number;
  file_size: number;
  file_size_mb: number;
}

export interface DownloadedVersionMeta {
  id: string;
  name: string;
  downloadedAt: string;
  verses_count: number;
  file_size_mb: number;
}

/**
 * Estado de una versión. Con todo incluido solo hay dos: 'ready'
 * (la base está abierta y la versión se lee de ella; es el estado
 * normal desde el primer instante) y 'unknown' (web, o la base aún
 * no abre). No existen estados «parcial» ni «instalando»: en el
 * teléfono no corre ningún proceso que pueda dejar una versión a
 * medias.
 */
export type RealVersionStatus = 'ready' | 'unknown';

export interface VersionReality {
  id: string;
  status: RealVersionStatus;
  /** Versículos con texto real en la columna de la versión. */
  realCount: number;
  /** Versículos esperados según la edición (manifiesto de datos). */
  expected: number;
}

class VersionManagerService {
  private initialized = false;
  /** Conteo real por versión (de la base); null = aún no medido. */
  private realCounts: Map<string, number> | null = null;
  private listeners = new Set<() => void>();

  // ---------- observabilidad (selector y «Acerca de») ----------

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private notify(): void {
    this.listeners.forEach((fn) => { try { fn(); } catch { /* oyente roto no tumba el servicio */ } });
  }

  async initialize(): Promise<void> {
    this.initialized = true;
  }

  // ---------- verdad desde la base ----------

  /**
   * Mide la base y actualiza el conteo real de TODAS las versiones.
   * Es una sola consulta de conteo sobre `verses`; no instala,
   * repara ni modifica nada — la base ya viene completa.
   */
  async refreshRealStatus(): Promise<Map<string, VersionReality>> {
    const out = new Map<string, VersionReality>();
    if (Platform.OS !== 'web' && databaseService.isReady()) {
      const counts = await databaseService.getVersionVerseCounts();
      if (Object.keys(counts).length) {
        this.realCounts = new Map(Object.entries(counts));
      }
    }
    for (const id of Object.keys(EXPECTED_VERSES)) {
      out.set(id, this.realityFor(id));
    }
    this.notify();
    return out;
  }

  private realityFor(versionId: string): VersionReality {
    const expected = expectedVersesFor(versionId);
    if (Platform.OS === 'web' || !databaseService.isReady()) {
      return { id: versionId, status: 'unknown', realCount: 0, expected };
    }
    // Medido: el conteo real. Sin medir aún: el esperado — la base
    // verificada en construcción trae exactamente eso, así que la
    // cifra mostrada es la misma antes y después de medir.
    const realCount = this.realCounts?.get(versionId) ?? expected;
    return { id: versionId, status: 'ready', realCount, expected };
  }

  /** Estado de una versión (síncrono, desde la última medición). */
  getVersionStatus(versionId: string): VersionReality {
    return this.realityFor(versionId);
  }

  /**
   * ¿La versión se puede leer? Todas las del catálogo vienen dentro
   * de la app: en nativo, sí en cuanto la base abrió. (El nombre
   * conserva el lenguaje histórico de «descargada»; ya no se
   * descarga nada.)
   */
  isVersionDownloaded(versionId: string): boolean {
    if (!EXPECTED_VERSES[versionId]) return false;
    if (Platform.OS === 'web') return false;
    return databaseService.isReady();
  }

  /** Alias: incluida en la app y legible. */
  isVersionInstalled(versionId: string): boolean {
    return this.isVersionDownloaded(versionId);
  }

  getDownloadedVersions(): DownloadedVersionMeta[] {
    return SECONDARY_VERSIONS.filter((v) => v.isBundled).map((v) => ({
      id: v.id,
      name: v.name,
      downloadedAt: '',
      verses_count: this.realityFor(v.id).realCount || expectedVersesFor(v.id),
      file_size_mb: v.downloadSizeMB || 5,
    }));
  }

  getTotalStorageMB(): number {
    let total = 0;
    this.getDownloadedVersions().forEach((info) => { total += info.file_size_mb || 0; });
    return Math.round(total * 10) / 10;
  }

  async getAvailableVersions(): Promise<VersionInfo[]> {
    await this.refreshRealStatus().catch(() => {});
    return SECONDARY_VERSIONS.filter((v) => v.isBundled).map((v) => ({
      id: v.id,
      name: v.name,
      language: v.language,
      verses_count: this.realityFor(v.id).realCount || expectedVersesFor(v.id),
      file_size: Math.round((v.downloadSizeMB || 5) * 1e6),
      file_size_mb: v.downloadSizeMB || 5,
    }));
  }

  // ---------- lectura ----------

  /** Capítulo de una versión incluida (lo usa la vista web/compat). */
  async getChapterVerses(
    versionId: string, bookName: string, chapter: number
  ): Promise<Map<number, string>> {
    const map = new Map<number, string>();
    if (Platform.OS === 'web' || !this.isVersionDownloaded(versionId)) return map;
    const verses = await databaseService.getVerses(bookName, chapter);
    const field = SECONDARY_VERSIONS.find((v) => v.id === versionId)?.textField;
    if (!field) return map;
    for (const v of verses) {
      const text = v[field];
      if (text) map.set(v.verse, text);
    }
    return map;
  }

  async getVerseText(
    versionId: string, bookName: string, chapter: number, verse: number
  ): Promise<string | null> {
    if (!this.isVersionDownloaded(versionId)) return null;
    const text = await databaseService.getVerseInVersion(versionId, bookName, chapter, verse);
    return text || null;
  }
}

export const versionManager = new VersionManagerService();
export default versionManager;
