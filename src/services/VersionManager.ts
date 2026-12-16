/**
 * VersionManager — Versiones INCLUIDAS en la app (7.1.4).
 *
 * Hasta 7.1.3 cada versión extra era un paquete SQLite que se DESCARGABA
 * de un servidor (EXPO_PUBLIC_BIBLE_PACK_URL); en el dispositivo del
 * dueño TODAS las descargas fallaron. Decisión del dueño (15-dic-2026):
 * empaquetar todo — los paquetes .db viajan como assets dentro de la
 * app (src/services/bundledPacks.ts) y «instalar» una versión es copiar
 * el asset al directorio de SQLite, validarlo e importarlo a bible.db
 * con el ATTACH de DatabaseService.importPackFile, como antes.
 *
 * - Sin red: ninguna ruta de este servicio toca internet.
 * - `ensureBundledVersions()` corre en el arranque (App.tsx) e instala
 *   en silencio todas las versiones que falten; la primera vez tarda
 *   unos segundos y después es un no-op (marca en AsyncStorage).
 * - Las versiones ya importadas por descargas viejas se respetan: su
 *   meta guardada sigue valiendo y no se reimportan.
 * - En web no hay paquetes: la vista web usa el backend (WebBibleService).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { Asset } from 'expo-asset';
import { databaseService } from './DatabaseService';
import { SECONDARY_VERSIONS } from '../constants/bibleVersions';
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

/** Ids de versiones que viajan como paquete dentro de la app. */
export const BUNDLED_PACK_IDS: string[] = Object.keys(BUNDLED_PACK_MODULES);

class VersionManagerService {
  private installedVersions: Map<string, DownloadedVersionMeta> = new Map();
  private initialized = false;
  private ensurePromise: Promise<void> | null = null;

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

  /**
   * ¿La versión ya está en bible.db y lista para leer? Las versiones
   * sin paquete (tzotzil y RV1960) nacen dentro de bible.db: siempre
   * están listas. Las de paquete cuentan cuando su importación terminó.
   */
  isVersionDownloaded(versionId: string): boolean {
    if (!BUNDLED_PACK_MODULES[versionId]) return true;
    return this.installedVersions.has(versionId);
  }

  /** Alias con el lenguaje nuevo: incluida e instalada. */
  isVersionInstalled(versionId: string): boolean {
    return this.isVersionDownloaded(versionId);
  }

  getDownloadedVersions(): DownloadedVersionMeta[] {
    return Array.from(this.installedVersions.values());
  }

  getTotalStorageMB(): number {
    let total = 0;
    this.installedVersions.forEach((info) => { total += info.file_size_mb || 0; });
    return Math.round(total * 10) / 10;
  }

  async getAvailableVersions(): Promise<VersionInfo[]> {
    return SECONDARY_VERSIONS.filter((v) => v.isBundled).map((v) => ({
      id: v.id,
      name: v.name,
      language: v.language,
      verses_count: 31105,
      file_size: Math.round((v.downloadSizeMB || 5) * 1e6),
      file_size_mb: v.downloadSizeMB || 5,
    }));
  }

  /**
   * Instala TODAS las versiones incluidas que falten. Idempotente y
   * seguro de llamar en cada arranque: con la marca puesta y la meta
   * completa, regresa de inmediato. Los fallos individuales se
   * registran y se reintentan en el siguiente arranque (la marca solo
   * se pone cuando el catálogo completo quedó instalado).
   */
  async ensureBundledVersions(
    onProgress?: (done: number, total: number, versionId: string) => void
  ): Promise<void> {
    if (Platform.OS === 'web' || !SQLite) return;
    if (this.ensurePromise) return this.ensurePromise;
    this.ensurePromise = (async () => {
      try {
        await this.initialize();
        const pending = BUNDLED_PACK_IDS.filter((id) => !this.installedVersions.has(id));
        if (pending.length === 0) return;
        const total = pending.length;
        let done = 0;
        for (const id of pending) {
          const ok = await this.installBundledVersion(id).catch((e) => {
            console.error(`[VersionManager] install ${id} failed:`, e);
            return false;
          });
          if (ok) done++;
          onProgress?.(done, total, id);
        }
        if (done === total) {
          await AsyncStorage.setItem(BUNDLED_INSTALL_KEY, new Date().toISOString()).catch(() => {});
        }
      } finally {
        this.ensurePromise = null;
      }
    })();
    return this.ensurePromise;
  }

  /**
   * Instala UNA versión desde su asset incluido: copia el .db al
   * directorio de SQLite, valida meta + conteo contra el archivo real
   * e importa con ATTACH. Devuelve true si la versión quedó lista.
   * (Nombre histórico `downloadVersion` conservado por compatibilidad
   * con las pantallas; ya no descarga nada.)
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
    if (this.installedVersions.has(versionId)) {
      report(100, 'complete');
      return true;
    }
    const sqliteDirUri = `${FileSystem.documentDirectory}SQLite/`;
    const packName = `pack_${versionId}.db`;
    const packPath = `${sqliteDirUri}${packName}`;
    try {
      await FileSystem.makeDirectoryAsync(sqliteDirUri, { intermediates: true }).catch(() => {});
      report(5, 'downloading');
      // El asset incluido se materializa en caché y se copia al
      // directorio de SQLite con el nombre que openDatabaseAsync espera.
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
      if (imported !== total) {
        throw new Error(`Importación incompleta: ${imported} de ${total} versículos.`);
      }
      this.installedVersions.set(versionId, {
        id: versionId,
        name: version.name,
        downloadedAt: new Date().toISOString(),
        verses_count: imported,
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
