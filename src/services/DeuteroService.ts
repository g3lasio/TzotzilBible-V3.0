/**
 * DeuteroService — Módulo de libros deuterocanónicos (corrección de
 * fidelidad, bloque E).
 *
 * Los deuterocanónicos NO forman parte del canon de 66 ni de bible.db:
 * cada versión cuya edición los incluye (DHH en su edición con
 * deuterocanónicos, TLA en la suya) tiene un paquete SQLite separado
 * (<versión>-deutero.db, generado por scripts/data/build_data.py) que se
 * descarga bajo demanda y se CONSERVA como archivo propio. Este servicio
 * lo abre y lo lee directamente; nada se importa a la tabla de los 66.
 *
 * La URL base es la misma de los paquetes de versiones
 * (EXPO_PUBLIC_BIBLE_PACK_URL). Sin servidor configurado, el módulo se
 * ofrece con el mismo aviso que las descargas de versiones.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { PACK_BASE_URL } from './VersionManager';

let SQLite: typeof import('expo-sqlite') | null = null;
if (Platform.OS !== 'web') {
  SQLite = require('expo-sqlite');
}

const META_KEY = 'deutero_packs_meta';

export interface DeuteroBook {
  id: number;
  name: string;
  chapters_count: number;
}

export interface DeuteroVerse {
  verse: number;
  text: string;
}

interface DeuteroMeta {
  downloadedAt: string;
  books: number;
  verses: number;
}

class DeuteroServiceClass {
  private meta: Map<string, DeuteroMeta> = new Map();
  private dbs: Map<string, any> = new Map();
  private initialized = false;

  async initialize(): Promise<void> {
    if (this.initialized) return;
    try {
      const raw = await AsyncStorage.getItem(META_KEY);
      if (raw) {
        const obj = JSON.parse(raw) as Record<string, DeuteroMeta>;
        for (const [id, m] of Object.entries(obj)) this.meta.set(id, m);
      }
    } catch (error) {
      console.error('[DeuteroService] init error:', error);
    }
    this.initialized = true;
  }

  private async persist(): Promise<void> {
    const obj: Record<string, DeuteroMeta> = {};
    this.meta.forEach((m, id) => { obj[id] = m; });
    await AsyncStorage.setItem(META_KEY, JSON.stringify(obj));
  }

  isDownloaded(versionId: string): boolean {
    return this.meta.has(versionId);
  }

  private packName(versionId: string): string {
    return `deutero_${versionId}.db`;
  }

  private async openDb(versionId: string): Promise<any | null> {
    if (this.dbs.has(versionId)) return this.dbs.get(versionId);
    if (Platform.OS === 'web' || !SQLite) return null;
    // Directorio propio de expo-sqlite (ruta plana), no la URI file:// de
    // expo-file-system: cada API recibe la forma que le corresponde.
    const db = await SQLite.openDatabaseAsync(
      this.packName(versionId), undefined, SQLite.defaultDatabaseDirectory
    );
    this.dbs.set(versionId, db);
    return db;
  }

  /** Descarga el paquete deuterocanónico de una versión y lo conserva. */
  async download(
    versionId: string,
    onProgress?: (progress: number, error?: string) => void
  ): Promise<boolean> {
    if (Platform.OS === 'web' || !SQLite) {
      onProgress?.(0, 'Las descargas están disponibles en la app de Android/iOS.');
      return false;
    }
    if (!PACK_BASE_URL) {
      onProgress?.(0, 'El servidor de descargas aún no está configurado.');
      return false;
    }
    const sqliteDir = `${FileSystem.documentDirectory}SQLite/`;
    const packPath = `${sqliteDir}${this.packName(versionId)}`;
    try {
      await FileSystem.makeDirectoryAsync(sqliteDir, { intermediates: true }).catch(() => {});
      const resumable = FileSystem.createDownloadResumable(
        `${PACK_BASE_URL}/${versionId}-deutero.db`,
        packPath,
        {},
        (p) => {
          if (p.totalBytesExpectedToWrite > 0) {
            onProgress?.(Math.round((p.totalBytesWritten / p.totalBytesExpectedToWrite) * 100));
          }
        }
      );
      const result = await resumable.downloadAsync();
      if (!result || result.status !== 200) {
        throw new Error(`Descarga fallida (HTTP ${result?.status ?? 'sin respuesta'})`);
      }
      const db = await this.openDb(versionId);
      const kind = await db.getFirstAsync(
        "SELECT value FROM meta WHERE key = 'kind'"
      ) as { value: string } | null;
      const owner = await db.getFirstAsync(
        "SELECT value FROM meta WHERE key = 'version_id'"
      ) as { value: string } | null;
      if (!kind || kind.value !== 'deutero' || !owner || owner.value !== versionId) {
        throw new Error('El paquete descargado no es el módulo deuterocanónico de esta versión.');
      }
      const books = await db.getFirstAsync(
        'SELECT COUNT(*) AS n FROM deutero_books'
      ) as { n: number };
      const verses = await db.getFirstAsync(
        'SELECT COUNT(*) AS n FROM deutero_verses'
      ) as { n: number };
      this.meta.set(versionId, {
        downloadedAt: new Date().toISOString(),
        books: books.n,
        verses: verses.n,
      });
      await this.persist();
      onProgress?.(100);
      return true;
    } catch (error) {
      console.error('[DeuteroService] download error:', error);
      await FileSystem.deleteAsync(packPath, { idempotent: true }).catch(() => {});
      onProgress?.(0, (error as Error).message);
      return false;
    }
  }

  async remove(versionId: string): Promise<void> {
    const db = this.dbs.get(versionId);
    if (db) {
      await db.closeAsync().catch(() => {});
      this.dbs.delete(versionId);
    }
    const packPath = `${FileSystem.documentDirectory}SQLite/${this.packName(versionId)}`;
    await FileSystem.deleteAsync(packPath, { idempotent: true }).catch(() => {});
    this.meta.delete(versionId);
    await this.persist();
  }

  async getBooks(versionId: string): Promise<DeuteroBook[]> {
    try {
      const db = await this.openDb(versionId);
      if (!db) return [];
      return await db.getAllAsync(
        'SELECT id, name, chapters_count FROM deutero_books ORDER BY id'
      ) as DeuteroBook[];
    } catch (error) {
      console.error('[DeuteroService] getBooks error:', error);
      return [];
    }
  }

  async getVerses(
    versionId: string, bookId: number, chapter: number
  ): Promise<DeuteroVerse[]> {
    try {
      const db = await this.openDb(versionId);
      if (!db) return [];
      return await db.getAllAsync(
        'SELECT verse, text FROM deutero_verses WHERE book_id = ? AND chapter = ? ORDER BY verse',
        [bookId, chapter]
      ) as DeuteroVerse[];
    } catch (error) {
      console.error('[DeuteroService] getVerses error:', error);
      return [];
    }
  }
}

export const deuteroService = new DeuteroServiceClass();
export default DeuteroServiceClass;
