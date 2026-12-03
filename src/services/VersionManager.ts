/**
 * VersionManager — Descarga de versiones bajo demanda (Fase 1).
 *
 * Modelo nuevo (pipeline único): cada versión extra es un PAQUETE SQLite
 * (<version>.db) generado por scripts/data/build_data.py desde los JSON
 * maestros. La app incluida trae solo Tzotzil + RV1960 en bible.db; al
 * descargar un paquete, sus textos se importan a bible.db (columna de la
 * versión + índice FTS5) y el paquete temporal se borra.
 *
 * La URL base de los paquetes se configura con la variable de entorno
 * EXPO_PUBLIC_BIBLE_PACK_URL (carpeta pública con los .db generados).
 * Sin esa variable, la descarga queda deshabilitada con un aviso claro:
 * el alojamiento de los paquetes es decisión de infraestructura del dueño.
 *
 * En web no hay descargas: la vista web usa el backend (WebBibleService).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { databaseService } from './DatabaseService';
import { SECONDARY_VERSIONS } from '../constants/bibleVersions';

let SQLite: typeof import('expo-sqlite') | null = null;
if (Platform.OS !== 'web') {
  SQLite = require('expo-sqlite');
}

const VERSION_META_KEY = 'downloaded_versions_meta';
const PACK_PAGE_SIZE = 2000;

export const PACK_BASE_URL: string =
  (process.env.EXPO_PUBLIC_BIBLE_PACK_URL || '').replace(/\/$/, '');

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

class VersionManagerService {
  private downloadedVersions: Map<string, DownloadedVersionMeta> = new Map();
  private initialized = false;

  async initialize(): Promise<void> {
    if (this.initialized) return;
    try {
      const metaJson = await AsyncStorage.getItem(VERSION_META_KEY);
      if (metaJson) {
        const meta = JSON.parse(metaJson) as Record<string, DownloadedVersionMeta>;
        for (const [id, info] of Object.entries(meta)) {
          this.downloadedVersions.set(id, info);
        }
      }
    } catch (error) {
      console.error('[VersionManager] Error initializing:', error);
    }
    this.initialized = true;
  }

  private async persistMeta(): Promise<void> {
    const obj: Record<string, DownloadedVersionMeta> = {};
    this.downloadedVersions.forEach((info, id) => { obj[id] = info; });
    await AsyncStorage.setItem(VERSION_META_KEY, JSON.stringify(obj));
  }

  isVersionDownloaded(versionId: string): boolean {
    return this.downloadedVersions.has(versionId);
  }

  getDownloadedVersions(): DownloadedVersionMeta[] {
    return Array.from(this.downloadedVersions.values());
  }

  getTotalStorageMB(): number {
    let total = 0;
    this.downloadedVersions.forEach((info) => { total += info.file_size_mb || 0; });
    return Math.round(total * 10) / 10;
  }

  async getAvailableVersions(): Promise<VersionInfo[]> {
    return SECONDARY_VERSIONS.filter((v) => v.isDownloadable).map((v) => ({
      id: v.id,
      name: v.name,
      language: v.language,
      verses_count: 31105,
      file_size: Math.round((v.downloadSizeMB || 5) * 1e6),
      file_size_mb: v.downloadSizeMB || 5,
    }));
  }

  /**
   * Descarga el paquete de una versión y lo importa a bible.db.
   * Devuelve true si la versión quedó lista para leer y buscar.
   */
  async downloadVersion(
    versionId: string,
    onProgress?: (progress: VersionDownloadProgress) => void
  ): Promise<boolean> {
    const report = (progress: number, status: VersionDownloadProgress['status'], error?: string) => {
      onProgress?.({ versionId, progress, status, error });
    };
    if (Platform.OS === 'web' || !SQLite) {
      report(0, 'error', 'Las descargas están disponibles en la app de Android/iOS.');
      return false;
    }
    if (!PACK_BASE_URL) {
      report(0, 'error', 'El servidor de descargas aún no está configurado.');
      return false;
    }
    const version = SECONDARY_VERSIONS.find((v) => v.id === versionId);
    if (!version) {
      report(0, 'error', `Versión desconocida: ${versionId}`);
      return false;
    }
    const sqliteDir = `${FileSystem.documentDirectory}SQLite/`;
    const packName = `pack_${versionId}.db`;
    const packPath = `${sqliteDir}${packName}`;
    try {
      await FileSystem.makeDirectoryAsync(sqliteDir, { intermediates: true }).catch(() => {});
      report(1, 'downloading');
      const resumable = FileSystem.createDownloadResumable(
        `${PACK_BASE_URL}/${versionId}.db`,
        packPath,
        {},
        (p) => {
          if (p.totalBytesExpectedToWrite > 0) {
            report(Math.round((p.totalBytesWritten / p.totalBytesExpectedToWrite) * 70), 'downloading');
          }
        }
      );
      const result = await resumable.downloadAsync();
      if (!result || result.status !== 200) {
        throw new Error(`Descarga fallida (HTTP ${result?.status ?? 'sin respuesta'})`);
      }

      report(72, 'processing');
      const packDb = await SQLite.openDatabaseAsync(packName, undefined, sqliteDir);
      try {
        const metaRow = await packDb.getFirstAsync(
          "SELECT value FROM meta WHERE key = 'version_id'"
        ) as { value: string } | null;
        if (!metaRow || metaRow.value !== versionId) {
          throw new Error('El paquete descargado no corresponde a la versión pedida.');
        }
        const countRow = await packDb.getFirstAsync(
          'SELECT COUNT(*) AS n FROM pack_verses'
        ) as { n: number };
        const total = countRow.n;
        let offset = 0;
        let imported = 0;
        while (offset < total) {
          const rows = await packDb.getAllAsync(
            'SELECT book_id, chapter, verse, text FROM pack_verses ORDER BY book_id, chapter, verse LIMIT ? OFFSET ?',
            [PACK_PAGE_SIZE, offset]
          ) as any[];
          if (rows.length === 0) break;
          imported += await databaseService.importPackRows(
            versionId,
            rows.map((r: any) => [r.book_id, r.chapter, r.verse, r.text] as [number, number, number, string])
          );
          offset += rows.length;
          report(72 + Math.round((offset / total) * 26), 'processing');
        }
        this.downloadedVersions.set(versionId, {
          id: versionId,
          name: version.name,
          downloadedAt: new Date().toISOString(),
          verses_count: imported,
          file_size_mb: version.downloadSizeMB || 5,
        });
        await this.persistMeta();
      } finally {
        await packDb.closeAsync().catch(() => {});
        await FileSystem.deleteAsync(packPath, { idempotent: true }).catch(() => {});
      }
      report(100, 'complete');
      return true;
    } catch (error) {
      console.error('[VersionManager] downloadVersion error:', error);
      await FileSystem.deleteAsync(packPath, { idempotent: true }).catch(() => {});
      report(0, 'error', (error as Error).message);
      return false;
    }
  }

  async deleteVersion(versionId: string): Promise<boolean> {
    try {
      await databaseService.removePack(versionId);
      this.downloadedVersions.delete(versionId);
      await this.persistMeta();
      return true;
    } catch (error) {
      console.error('[VersionManager] deleteVersion error:', error);
      return false;
    }
  }

  /** Capítulo de una versión descargada (lo usa la vista web/compat). */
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
