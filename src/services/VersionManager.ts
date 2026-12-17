/**
 * VersionManager — Versiones INCLUIDAS en la app (7.1.5).
 *
 * Corrección 7.1.5 (reporte del dueño en su iPhone, 16-dic-2026):
 * en 7.1.4 el selector decía «Incluida ✓» para las 15 versiones, pero
 * al cambiar a NVI/LBLA/etc. no había contenido. Causas confirmadas:
 *  1. `isVersionDownloaded()` confiaba SOLO en el meta de AsyncStorage
 *     (incluido el meta heredado del sistema de descargas de ≤7.1.3,
 *     cuyas descargas fallaron todas) y nunca miraba la base.
 *  2. `ensureBundledVersions()` corría en segundo plano sin UI ni
 *     compuerta: si fallaba o se interrumpía, nada reintentaba a la
 *     vista ni avisaba.
 *  3. `installBundledVersion()` decidía el éxito por `upd.changes`
 *     de la importación, sin leer de vuelta el conteo real.
 *
 * Regla nueva — LA BASE ES LA FUENTE DE VERDAD:
 *  - El estado de cada versión se deriva de
 *    DatabaseService.getVersionVerseCounts() comparado contra
 *    EXPECTED_VERSES (assets/data-manifest.json): ready / partial /
 *    missing. AsyncStorage queda como CACHÉ de metadatos (fecha,
 *    tamaño), nunca como prueba de instalación.
 *  - Al arrancar, `ensureBundledVersions()` RECONCILIA: toda versión
 *    cuyo conteo real esté bajo lo esperado se (re)instala, tenga el
 *    meta que tenga (caso «meta envenenado»: meta dice instalada y la
 *    columna está vacía → se reinstala igual).
 *  - Tras cada importación se VERIFICA con la consulta de conteo;
 *    solo entonces la versión se marca lista.
 *  - El estado es observable (subscribe): la franja de preparación de
 *    App.tsx y el selector muestran el avance real y VersesScreen
 *    recarga el capítulo abierto cuando su versión queda lista.
 *
 * Sin red en ninguna ruta. En web no hay paquetes: la vista web usa el
 * backend (WebBibleService).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { Asset } from 'expo-asset';
import { databaseService } from './DatabaseService';
import { SECONDARY_VERSIONS } from '../constants/bibleVersions';
import { EXPECTED_VERSES, expectedVersesFor } from '../constants/expectedVersions';
import { BUNDLED_PACK_MODULES } from './bundledPacks';

let SQLite: typeof import('expo-sqlite') | null = null;
if (Platform.OS !== 'web') {
  SQLite = require('expo-sqlite');
}

const VERSION_META_KEY = 'downloaded_versions_meta';
const BUNDLED_INSTALL_KEY = 'bundled_versions_installed_v1';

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

export interface VersionDownloadProgress {
  versionId: string;
  progress: number; // 0-100
  status: 'idle' | 'downloading' | 'processing' | 'complete' | 'error';
  error?: string;
}

/** Estado REAL de una versión, derivado del conteo en bible.db. */
export type RealVersionStatus = 'ready' | 'partial' | 'missing' | 'installing' | 'unknown';

export interface VersionReality {
  id: string;
  status: RealVersionStatus;
  /** Versículos con texto real en la columna de la versión. */
  realCount: number;
  /** Versículos esperados según el manifiesto de datos. */
  expected: number;
}

export type InstallPhase = 'idle' | 'checking' | 'installing' | 'done' | 'incomplete';

export interface BundledInstallState {
  phase: InstallPhase;
  /** Versiones de paquete ya listas (conteo real verificado). */
  done: number;
  /** Total de versiones de paquete incluidas. */
  total: number;
  /** Versión que se está preparando ahora mismo, si alguna. */
  currentId: string | null;
  /** Última versión verificada como lista (para «NVI ✓ 31,087»). */
  lastReadyId: string | null;
  lastReadyCount: number;
  /** Versiones cuyo último intento terminó en fallo declarado (7.1.6). */
  failedIds: string[];
}

/**
 * Tope duro por instalación (7.1.6): si preparar una versión tarda más
 * que esto, el intento se declara FALLIDO y la reconciliación sigue con
 * la siguiente. Ninguna versión puede dejar el proceso «descargando»
 * para siempre: toda instalación termina en lista o en fallo visible.
 */
const INSTALL_TIMEOUT_MS = 180_000;

function withInstallTimeout<T>(promise: Promise<T>, versionId: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(
        `Preparar ${versionId} tardó más de ${Math.round(INSTALL_TIMEOUT_MS / 1000)} s; se declara fallida.`
      )),
      INSTALL_TIMEOUT_MS
    );
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

/** Ids de versiones que viajan como paquete dentro de la app. */
export const BUNDLED_PACK_IDS: string[] = Object.keys(BUNDLED_PACK_MODULES);

/** Ids que viven dentro de bible.db (siempre listas si la base abrió). */
const BASE_VERSION_IDS = ['tzotzil', 'rv1960'];

class VersionManagerService {
  private installedVersions: Map<string, DownloadedVersionMeta> = new Map();
  private initialized = false;
  private ensurePromise: Promise<void> | null = null;
  /** Conteo real por versión (de la base); null = aún no medido. */
  private realCounts: Map<string, number> | null = null;
  private installingIds = new Set<string>();
  private installState: BundledInstallState = {
    phase: 'idle', done: 0, total: BUNDLED_PACK_IDS.length,
    currentId: null, lastReadyId: null, lastReadyCount: 0,
    failedIds: [],
  };
  private listeners = new Set<() => void>();

  // ---------- observabilidad (franja de preparación, selector, lector) ----------

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private notify(): void {
    this.listeners.forEach((fn) => { try { fn(); } catch { /* oyente roto no tumba el servicio */ } });
  }

  getInstallState(): BundledInstallState {
    return { ...this.installState };
  }

  private setInstallState(patch: Partial<BundledInstallState>): void {
    this.installState = { ...this.installState, ...patch };
    this.notify();
  }

  // ---------- meta (caché, NUNCA prueba) ----------

  async initialize(): Promise<void> {
    if (this.initialized) return;
    try {
      const metaJson = await AsyncStorage.getItem(VERSION_META_KEY);
      if (metaJson) {
        const meta = JSON.parse(metaJson) as Record<string, DownloadedVersionMeta>;
        for (const [id, info] of Object.entries(meta)) {
          this.installedVersions.set(id, info);
        }
      }
    } catch (error) {
      console.error('[VersionManager] Error initializing:', error);
    }
    this.initialized = true;
  }

  private async persistMeta(): Promise<void> {
    const obj: Record<string, DownloadedVersionMeta> = {};
    this.installedVersions.forEach((info, id) => { obj[id] = info; });
    await AsyncStorage.setItem(VERSION_META_KEY, JSON.stringify(obj));
  }

  // ---------- verdad desde la base ----------

  /**
   * Mide la base y actualiza el estado real de TODAS las versiones.
   * También reconcilia el caché: el meta de una versión que la base
   * no confirma se retira; el de una lista se conserva/crea.
   */
  async refreshRealStatus(): Promise<Map<string, VersionReality>> {
    const out = new Map<string, VersionReality>();
    if (Platform.OS === 'web' || !databaseService.isReady()) {
      for (const id of Object.keys(EXPECTED_VERSES)) {
        out.set(id, { id, status: 'unknown', realCount: 0, expected: expectedVersesFor(id) });
      }
      return out;
    }
    const counts = await databaseService.getVersionVerseCounts();
    this.realCounts = new Map(Object.entries(counts));
    let metaChanged = false;
    for (const id of Object.keys(EXPECTED_VERSES)) {
      const reality = this.realityFor(id);
      out.set(id, reality);
      if (BUNDLED_PACK_MODULES[id]) {
        if (reality.status === 'ready' && !this.installedVersions.has(id)) {
          const version = SECONDARY_VERSIONS.find((v) => v.id === id);
          this.installedVersions.set(id, {
            id, name: version?.name || id, downloadedAt: new Date().toISOString(),
            verses_count: reality.realCount, file_size_mb: version?.downloadSizeMB || 5,
          });
          metaChanged = true;
        }
        if (reality.status !== 'ready' && this.installedVersions.has(id)) {
          // Meta envenenado (≤7.1.3 o instalación interrumpida): la base
          // no lo confirma → fuera del caché; la reconciliación reinstala.
          this.installedVersions.delete(id);
          metaChanged = true;
        }
      }
    }
    if (metaChanged) await this.persistMeta().catch(() => {});
    const readyPacks = BUNDLED_PACK_IDS.filter((id) => this.realityFor(id).status === 'ready').length;
    if (this.installState.phase !== 'installing' && this.installState.phase !== 'checking') {
      this.installState = { ...this.installState, done: readyPacks, total: BUNDLED_PACK_IDS.length };
    }
    this.notify();
    return out;
  }

  private realityFor(versionId: string): VersionReality {
    const expected = expectedVersesFor(versionId);
    if (this.installingIds.has(versionId)) {
      return { id: versionId, status: 'installing', realCount: this.realCounts?.get(versionId) ?? 0, expected };
    }
    if (!this.realCounts) {
      // Aún sin medir la base: nada se afirma. Las de bible.db se dan
      // por listas solo si la base abrió; los paquetes, «unknown».
      if (BASE_VERSION_IDS.includes(versionId) && databaseService.isReady()) {
        return { id: versionId, status: 'ready', realCount: expected, expected };
      }
      return { id: versionId, status: 'unknown', realCount: 0, expected };
    }
    const realCount = this.realCounts.get(versionId) ?? 0;
    const status: RealVersionStatus =
      expected > 0 && realCount >= expected ? 'ready' : realCount > 0 ? 'partial' : 'missing';
    return { id: versionId, status, realCount, expected };
  }

  /** Estado real (síncrono, desde la última medición de la base). */
  getVersionStatus(versionId: string): VersionReality {
    return this.realityFor(versionId);
  }

  /**
   * ¿La versión está REALMENTE en bible.db y lista para leer?
   * Desde 7.1.5 esto se responde con el conteo de la base, no con el
   * meta: tzotzil/RV1960 siempre (viven en bible.db); los paquetes,
   * solo cuando su columna alcanza el conteo esperado.
   */
  isVersionDownloaded(versionId: string): boolean {
    if (!BUNDLED_PACK_MODULES[versionId]) return true;
    return this.realityFor(versionId).status === 'ready';
  }

  /** Alias con el lenguaje nuevo: incluida e instalada de verdad. */
  isVersionInstalled(versionId: string): boolean {
    return this.isVersionDownloaded(versionId);
  }

  getDownloadedVersions(): DownloadedVersionMeta[] {
    // Solo versiones confirmadas por la base (tras la primera medición).
    if (this.realCounts) {
      return Array.from(this.installedVersions.values())
        .filter((m) => this.realityFor(m.id).status === 'ready');
    }
    return Array.from(this.installedVersions.values());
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

  // ---------- reconciliación / instalación ----------

  /**
   * Reconcilia TODAS las versiones incluidas contra la base: mide el
   * conteo real de cada paquete y (re)instala los que estén bajo lo
   * esperado, sin importar el meta guardado. Idempotente; si la app
   * se cierra a mitad, el siguiente arranque reanuda (la medición se
   * repite y solo falta lo que la base no tenga). Observable vía
   * subscribe()/getInstallState() para la franja de preparación.
   */
  async ensureBundledVersions(
    onProgress?: (done: number, total: number, versionId: string) => void
  ): Promise<void> {
    if (Platform.OS === 'web' || !SQLite) return;
    if (this.ensurePromise) return this.ensurePromise;
    this.ensurePromise = (async () => {
      try {
        await this.initialize();
        this.setInstallState({ phase: 'checking', currentId: null });
        await this.refreshRealStatus();
        const pending = BUNDLED_PACK_IDS.filter(
          (id) => this.realityFor(id).status !== 'ready'
        );
        const total = BUNDLED_PACK_IDS.length;
        let done = total - pending.length;
        this.setInstallState({ phase: pending.length ? 'installing' : 'done', done, total, failedIds: [] });
        const failed: string[] = [];
        for (const id of pending) {
          this.setInstallState({ currentId: id });
          // Timeout duro por versión (7.1.6): un intento colgado se
          // declara fallido y la reconciliación CONTINÚA; el estado
          // siempre llega a un desenlace (done / incomplete).
          const ok = await withInstallTimeout(this.installBundledVersion(id), id).catch((e) => {
            console.error(`[VersionManager] install ${id} failed:`, e);
            // Si el intento quedó colgado, su entrada en installingIds
            // no debe sobrevivir: la versión pasa a fallo declarado.
            this.installingIds.delete(id);
            return false;
          });
          if (ok) {
            done++;
            const reality = this.realityFor(id);
            this.setInstallState({ done, lastReadyId: id, lastReadyCount: reality.realCount });
          } else {
            failed.push(id);
            this.setInstallState({ failedIds: [...failed] });
          }
          onProgress?.(done, total, id);
        }
        await this.refreshRealStatus();
        const stillPending = BUNDLED_PACK_IDS.filter(
          (id) => this.realityFor(id).status !== 'ready'
        );
        if (stillPending.length === 0) {
          await AsyncStorage.setItem(BUNDLED_INSTALL_KEY, new Date().toISOString()).catch(() => {});
          this.setInstallState({ phase: 'done', done: total, currentId: null, failedIds: [] });
        } else {
          // Sin callejón: la franja queda visible con «Reintentar» y
          // nombra las versiones que fallaron (fallo declarado, no
          // spinner eterno).
          this.setInstallState({ phase: 'incomplete', currentId: null, failedIds: stillPending });
        }
      } finally {
        this.ensurePromise = null;
        this.notify();
      }
    })();
    return this.ensurePromise;
  }

  /**
   * Prepara UNA versión a petición del usuario (selector): si la base
   * ya la confirma, regresa al instante; si no, la instala, verifica
   * por conteo y refresca el estado antes de devolver true.
   */
  async prepareVersion(versionId: string): Promise<boolean> {
    await this.initialize();
    await this.refreshRealStatus().catch(() => {});
    if (this.realityFor(versionId).status === 'ready') return true;
    // Mismo tope duro que la reconciliación (7.1.6): preparar desde el
    // selector tampoco puede quedarse «Preparando…» para siempre.
    const ok = await withInstallTimeout(this.installBundledVersion(versionId), versionId)
      .catch((e) => {
        console.error(`[VersionManager] prepare ${versionId} failed:`, e);
        this.installingIds.delete(versionId);
        return false;
      });
    await this.refreshRealStatus().catch(() => {});
    return ok && this.realityFor(versionId).status === 'ready';
  }

  /**
   * Instala UNA versión desde su asset incluido (sin red). Nombre
   * histórico `downloadVersion` conservado por compatibilidad.
   */
  async downloadVersion(
    versionId: string,
    onProgress?: (progress: VersionDownloadProgress) => void
  ): Promise<boolean> {
    return this.installBundledVersion(versionId, onProgress);
  }

  async installBundledVersion(
    versionId: string,
    onProgress?: (progress: VersionDownloadProgress) => void
  ): Promise<boolean> {
    const report = (progress: number, status: VersionDownloadProgress['status'], error?: string) => {
      onProgress?.({ versionId, progress, status, error });
    };
    if (Platform.OS === 'web' || !SQLite) {
      report(0, 'error', 'Las versiones incluidas se instalan en la app de Android/iOS.');
      return false;
    }
    const version = SECONDARY_VERSIONS.find((v) => v.id === versionId);
    const moduleId = BUNDLED_PACK_MODULES[versionId];
    if (!version || !moduleId) {
      report(0, 'error', `Versión desconocida: ${versionId}`);
      return false;
    }
    // Atajo SOLO si la base lo confirma (nunca por el meta guardado).
    if (this.realCounts && this.realityFor(versionId).status === 'ready') {
      report(100, 'complete');
      return true;
    }
    const sqliteDirUri = `${FileSystem.documentDirectory}SQLite/`;
    const packName = `pack_${versionId}.db`;
    const packPath = `${sqliteDirUri}${packName}`;
    this.installingIds.add(versionId);
    this.notify();
    try {
      await FileSystem.makeDirectoryAsync(sqliteDirUri, { intermediates: true }).catch(() => {});
      report(5, 'downloading');
      const asset = Asset.fromModule(moduleId);
      await asset.downloadAsync();
      if (!asset.localUri) throw new Error('El paquete incluido no se pudo preparar.');
      await FileSystem.copyAsync({ from: asset.localUri, to: packPath });
      report(40, 'processing');

      const packDb = await SQLite.openDatabaseAsync(
        packName, undefined, SQLite.defaultDatabaseDirectory
      );
      let packFsPath = packDb.databasePath;
      let total = 0;
      try {
        const metaRow = await packDb.getFirstAsync(
          "SELECT value FROM meta WHERE key = 'version_id'"
        ) as { value: string } | null;
        if (!metaRow || metaRow.value !== versionId) {
          throw new Error('El paquete incluido no corresponde a la versión pedida.');
        }
        const countRow = await packDb.getFirstAsync(
          'SELECT COUNT(*) AS n FROM pack_verses'
        ) as { n: number };
        total = countRow.n;
        if (!total) {
          throw new Error('El paquete incluido llegó vacío.');
        }
      } finally {
        await packDb.closeAsync().catch(() => {});
      }
      if (packFsPath.startsWith('file://')) {
        packFsPath = packFsPath.replace('file://', '');
      }
      const imported = await databaseService.importPackFile(versionId, packFsPath);

      // VERIFICACIÓN REAL (7.1.5): se lee de vuelta el conteo de la
      // columna en bible.db; `upd.changes` solo se registra. La
      // versión queda lista únicamente si la base alcanza lo esperado.
      const realCount = await databaseService.getVersionVerseCount(versionId);
      if (!this.realCounts) this.realCounts = new Map();
      this.realCounts.set(versionId, realCount);
      const expected = expectedVersesFor(versionId) || total;
      console.log(
        `[VersionManager] ${versionId}: importados=${imported} paquete=${total} realEnBase=${realCount} esperado=${expected}`
      );
      if (realCount < expected) {
        throw new Error(
          `Importación incompleta: la base tiene ${realCount} de ${expected} versículos de ${version.name}.`
        );
      }
      this.installedVersions.set(versionId, {
        id: versionId,
        name: version.name,
        downloadedAt: new Date().toISOString(),
        verses_count: realCount,
        file_size_mb: version.downloadSizeMB || 5,
      });
      await this.persistMeta();
      await FileSystem.deleteAsync(packPath, { idempotent: true }).catch(() => {});
      report(100, 'complete');
      return true;
    } catch (error) {
      console.error('[VersionManager] installBundledVersion error:', error);
      await FileSystem.deleteAsync(packPath, { idempotent: true }).catch(() => {});
      report(0, 'error', (error as Error).message);
      return false;
    } finally {
      this.installingIds.delete(versionId);
      this.notify();
    }
  }

  /** Capítulo de una versión instalada (lo usa la vista web/compat). */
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
