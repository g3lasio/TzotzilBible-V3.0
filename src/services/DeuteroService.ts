/**
 * DeuteroService — Módulo de libros deuterocanónicos (bloque E).
 *
 * Los deuterocanónicos NO forman parte del canon de 66 ni de bible.db:
 * cada versión cuya edición los incluye (DHH y TLA en las suyas) trae un
 * paquete SQLite separado (<versión>-deutero.db, generado por
 * scripts/data/build_data.py) que se CONSERVA como archivo propio. Este
 * servicio lo abre y lo lee directamente; nada se importa a la tabla
 * de los 66.
 *
 * 7.1.4: el paquete viaja INCLUIDO en la app (antes se descargaba y las
 * descargas fallaban). `ensureBundled(versionId)` copia el asset al
 * directorio de SQLite la primera vez y lo valida; sin red en ninguna
 * ruta.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { Asset } from 'expo-asset';
import { BUNDLED_DEUTERO_MODULES } from './bundledPacks';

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

  /** ¿El módulo de esta versión ya está copiado y validado en el dispositivo? */
  isDownloaded(versionId: string): boolean {
    return this.meta.has(versionId);
  }

  /** ¿La edición de la versión incluye deuterocanónicos empaquetados? */
  hasBundledPack(versionId: string): boolean {
    return !!BUNDLED_DEUTERO_MODULES[versionId];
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

  /**
   * Prepara el módulo deuterocanónico INCLUIDO de una versión: copia el
   * asset al directorio de SQLite (si aún no está) y lo valida contra
   * su meta. Nombre histórico `download` conservado por compatibilidad;
   * ya no descarga nada.
   */
  async download(
    versionId: string,
    onProgress?: (progress: number, error?: string) => void
  ): Promise<boolean> {
    return this.ensureBundled(versionId, onProgress);
  }

  async ensureBundled(
    versionId: string,
    onProgress?: (progress: number, error?: string) => void
  ): Promise<boolean> {
    if (Platform.OS === 'web' || !SQLite) {
      onProgress?.(0, 'El módulo incluido se prepara en la app de Android/iOS.');
      return false;
    }
    const moduleId = BUNDLED_DEUTERO_MODULES[versionId];
    if (!moduleId) {
      onProgress?.(0, 'Esta versión no incluye libros deuterocanónicos.');
      return false;
    }
    await this.initialize();
    if (this.meta.has(versionId)) {
      onProgress?.(100);
      return true;
    }
    const sqliteDir = `${FileSystem.documentDirectory}SQLite/`;
    const packPath = `${sqliteDir}${this.packName(versionId)}`;
    try {
      await FileSystem.makeDirectoryAsync(sqliteDir, { intermediates: true }).catch(() => {});
      const info = await FileSystem.getInfoAsync(packPath);
      if (!info.exists) {
        const asset = Asset.fromModule(moduleId);
        await asset.downloadAsync();
        if (!asset.localUri) throw new Error('El módulo incluido no se pudo preparar.');
        await FileSystem.copyAsync({ from: asset.localUri, to: packPath });
      }
      onProgress?.(60);
      const db = await this.openDb(versionId);
      if (!db) throw new Error('No se pudo abrir el módulo deuterocanónico.');
      const kind = await db.getFirstAsync(
        "SELECT value FROM meta WHERE key = 'kind'"
      ) as { value: string } | null;
      const owner = await db.getFirstAsync(
        "SELECT value FROM meta WHERE key = 'version_id'"
      ) as { value: string } | null;
      if (!kind || kind.value !== 'deutero' || !owner || owner.value !== versionId) {
        throw new Error('El módulo incluido no es el deuterocanónico de esta versión.');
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
      console.error('[DeuteroService] ensureBundled error:', error);
      onProgress?.(0, (error as Error).message);
      return false;
    }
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
