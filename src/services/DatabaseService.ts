import { Platform } from 'react-native';
import { buildFtsQuery } from '../utils/search';

// ============================================================
// CONDITIONAL IMPORTS - Only load native modules on native platforms
// ============================================================
let SQLite: typeof import('expo-sqlite') | null = null;

if (Platform.OS !== 'web') {
  SQLite = require('expo-sqlite');
}

// ============================================================
// FASE 1 — Pipeline único de datos.
// bible.db lo genera scripts/data/build_data.py desde los JSON maestros
// (data/masters/) y viaja DENTRO de la app con solo dos versiones:
// tzotzil + RV1960. Las demás versiones se descargan como paquetes
// (.db) y VersionManager las importa a esta misma base.
// La búsqueda usa el índice FTS5 `verses_fts` (unicode61 con
// remove_diacritics: insensible a acentos; los apóstrofos tokenizan
// como separadores, así que "juch' " y "juch" encuentran lo mismo).
// ============================================================

export interface BibleBook {
  id: number;
  name: string;
  book_number: number;
  testament: string;
  chapters_count: number;
}

export interface BibleVerse {
  id: number;
  book_id: number;
  book_name: string;
  chapter: number;
  verse: number;
  text: string;
  text_tzotzil?: string;
  text_spanish_rv1960?: string;
  text_spanish_nvi?: string;
  text_spanish_dhh?: string;
  text_spanish_tla?: string;
  text_spanish_lbla?: string;
  text_spanish_nbla?: string;
  text_spanish_ntv?: string;
  text_spanish_rva2015?: string;
  text_spanish_rvc?: string;
  text_spanish_tlai?: string;
  text_spanish_vbl?: string;
  text_spanish_bes?: string;
  text_spanish_pddpt?: string;
  text_english_nkjv?: string;
  // Allow dynamic version fields
  [key: string]: any;
}

export interface PromiseEntry {
  id: number;
  text: string;
  image_url: string;
}

/** Un resultado de búsqueda FTS5 con la versión en la que apareció. */
export interface SearchHit extends BibleVerse {
  versionField: string;
  versionId: string;
}

export type InitializationStatus = 'pending' | 'initializing' | 'ready' | 'web_fallback' | 'failed';

const EXPECTED_BOOKS_COUNT = 66;
const EXPECTED_VERSES_MIN = 31000;

/** versionId -> columna de texto en la tabla ancha `verses`. */
export const VERSION_FIELDS: Record<string, string> = {
  'tzotzil': 'text_tzotzil',
  'rv1960':  'text_spanish_rv1960',
  'nvi':     'text_spanish_nvi',
  'dhh':     'text_spanish_dhh',
  'tla':     'text_spanish_tla',
  'lbla':    'text_spanish_lbla',
  'nbla':    'text_spanish_nbla',
  'ntv':     'text_spanish_ntv',
  'rva2015': 'text_spanish_rva2015',
  'rvc':     'text_spanish_rvc',
  'tlai':    'text_spanish_tlai',
  'vbl':     'text_spanish_vbl',
  'bes':     'text_spanish_bes',
  'pddpt':   'text_spanish_pddpt',
  'nkjv':    'text_english_nkjv',
};

export const FIELD_TO_VERSION: Record<string, string> = Object.fromEntries(
  Object.entries(VERSION_FIELDS).map(([k, v]) => [v, k])
);

export { buildFtsQuery, ftsPhrase } from '../utils/search';

export class DatabaseService {
  private static instance: DatabaseService;
  private db: any = null;
  private static readonly DB_NAME = 'bible.db';
  private initStatus: InitializationStatus = 'pending';
  private initError: Error | null = null;
  private initPromise: Promise<boolean> | null = null;

  private constructor() {}

  static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  // ============================================================
  // INICIALIZACIÓN
  // ============================================================

  async initDatabase(): Promise<boolean> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.doInit();
    return this.initPromise;
  }

  async initialize(): Promise<boolean> {
    return this.initDatabase();
  }

  private async doInit(): Promise<boolean> {
    this.initStatus = 'initializing';
    try {
      if (Platform.OS === 'web' || !SQLite) {
        this.initStatus = 'web_fallback';
        return true;
      }
      // SQLiteProvider (App.tsx) ya copió el asset bible.db al directorio
      // de SQLite; aquí solo se abre.
      this.db = await SQLite.openDatabaseAsync(DatabaseService.DB_NAME);
      const ok = await this.validateDatabase();
      if (!ok) {
        throw new Error('La base de datos incluida no pasó la validación (libros/versículos).');
      }
      this.initStatus = 'ready';
      return true;
    } catch (error) {
      this.initError = error as Error;
      this.initStatus = 'failed';
      console.error('[DatabaseService] init error:', error);
      return false;
    }
  }

  private async validateDatabase(): Promise<boolean> {
    try {
      const books = await this.db.getFirstAsync('SELECT COUNT(*) AS n FROM books') as { n: number };
      const verses = await this.db.getFirstAsync('SELECT COUNT(*) AS n FROM verses') as { n: number };
      return books.n === EXPECTED_BOOKS_COUNT && verses.n >= EXPECTED_VERSES_MIN;
    } catch {
      return false;
    }
  }

  isReady(): boolean {
    return this.initStatus === 'ready';
  }

  isWebFallback(): boolean {
    return this.initStatus === 'web_fallback';
  }

  getStatus(): InitializationStatus {
    return this.initStatus;
  }

  getInitError(): Error | null {
    return this.initError;
  }

  /** Acceso de bajo nivel para VersionManager (importar paquetes). */
  getRawDb(): any {
    return this.db;
  }

  // ============================================================
  // VERDAD DE VERSIONES (7.1.5) — la base manda, no AsyncStorage
  // ============================================================

  /**
   * Conteo REAL de versículos con texto por versión: filas de `verses`
   * cuya columna de la versión no es NULL ni vacía. Es LA fuente de
   * verdad del estado de cada versión (VersionManager lo usa para
   * decidir ready/partial/missing); ningún meta guardado sustituye
   * esta consulta. Devuelve {} si la base aún no está lista.
   */
  async getVersionVerseCounts(): Promise<Record<string, number>> {
    if (!this.db || this.initStatus !== 'ready') return {};
    const entries = Object.entries(VERSION_FIELDS);
    const projections = entries
      .map(([id, field]) =>
        `COUNT(CASE WHEN ${field} IS NOT NULL AND trim(${field}) <> '' THEN 1 END) AS "${id}"`)
      .join(', ');
    const row = await this.db.getFirstAsync(
      `SELECT ${projections} FROM verses`
    ) as Record<string, number> | null;
    const out: Record<string, number> = {};
    for (const [id] of entries) out[id] = row?.[id] ?? 0;
    return out;
  }

  /** Conteo real de UNA versión (misma regla que getVersionVerseCounts). */
  async getVersionVerseCount(versionId: string): Promise<number> {
    const field = VERSION_FIELDS[versionId];
    if (!field || !this.db || this.initStatus !== 'ready') return 0;
    const row = await this.db.getFirstAsync(
      `SELECT COUNT(*) AS n FROM verses WHERE ${field} IS NOT NULL AND trim(${field}) <> ''`
    ) as { n: number } | null;
    return row?.n ?? 0;
  }

  // ============================================================
  // LECTURA
  // ============================================================

  async getBooks(): Promise<any[]> {
    try {
      if (!this.db || this.initStatus !== 'ready') return [];
      const result = await this.db.getAllAsync(
        'SELECT id, name, book_number, testament, chapters_count FROM books ORDER BY book_number'
      ) as any[];
      return result.map((row: any) => ({
        id: row.id,
        name: row.name,
        book_number: row.book_number,
        testament: row.testament,
        chapters: row.chapters_count,
      }));
    } catch (error) {
      console.error('[DatabaseService] getBooks error:', error);
      return [];
    }
  }

  async getChaptersCount(bookName: string): Promise<number[]> {
    try {
      if (!this.db || this.initStatus !== 'ready') return [];
      const result = await this.db.getFirstAsync(
        'SELECT chapters_count FROM books WHERE name = ?',
        [bookName]
      ) as { chapters_count: number } | null;
      if (result) {
        return Array.from({ length: result.chapters_count }, (_, i) => i + 1);
      }
      return [];
    } catch (error) {
      console.error('[DatabaseService] getChaptersCount error:', error);
      return [];
    }
  }

  private rowToVerse(row: any): BibleVerse {
    const verse: BibleVerse = {
      id: row.id,
      book_id: row.book_id,
      chapter: row.chapter,
      verse: row.verse,
      text: row.text_spanish_rv1960 || '',
      text_tzotzil: row.text_tzotzil || '',
      text_spanish_rv1960: row.text_spanish_rv1960 || '',
      book_name: row.book_name,
    };
    for (const field of Object.values(VERSION_FIELDS)) {
      if (field !== 'text_tzotzil' && field !== 'text_spanish_rv1960') {
        verse[field] = row[field] || '';
      }
    }
    return verse;
  }

  private allColumns(): string {
    return ['id', 'book_id', 'book_name', 'chapter', 'verse', ...Object.values(VERSION_FIELDS)].join(', ');
  }

  async getVerses(bookName: string, chapter: number): Promise<BibleVerse[]> {
    try {
      if (!this.db || this.initStatus !== 'ready') return [];
      const result = await this.db.getAllAsync(
        `SELECT ${this.allColumns()} FROM verses WHERE book_name = ? AND chapter = ? ORDER BY verse`,
        [bookName, chapter]
      ) as any[];
      return result.map((row: any) => this.rowToVerse(row));
    } catch (error) {
      console.error('[DatabaseService] getVerses error:', error);
      return [];
    }
  }

  async getVerse(bookName: string, chapter: number, verse: number): Promise<BibleVerse | null> {
    try {
      if (!this.db || this.initStatus !== 'ready') return null;
      const result = await this.db.getFirstAsync(
        `SELECT ${this.allColumns()} FROM verses WHERE book_name = ? AND chapter = ? AND verse = ?`,
        [bookName, chapter, verse]
      ) as any | null;
      return result ? this.rowToVerse(result) : null;
    } catch (error) {
      console.error('[DatabaseService] getVerse error:', error);
      return null;
    }
  }

  /** Versículo en UNA versión (para la vista paralela tzotzil↔español). */
  async getVerseInVersion(
    versionId: string, bookName: string, chapter: number, verse: number
  ): Promise<string> {
    const field = VERSION_FIELDS[versionId];
    if (!field || !this.db || this.initStatus !== 'ready') return '';
    try {
      const row = await this.db.getFirstAsync(
        `SELECT ${field} AS t FROM verses WHERE book_name = ? AND chapter = ? AND verse = ?`,
        [bookName, chapter, verse]
      ) as { t: string } | null;
      return row?.t || '';
    } catch {
      return '';
    }
  }

  // ============================================================
  // BÚSQUEDA FTS5
  // ============================================================

  /**
   * Búsqueda de texto completo en TODAS las versiones presentes en la
   * base (incluidas + importadas), insensible a acentos y apóstrofos.
   */
  async searchFTS(query: string, limit = 100): Promise<SearchHit[]> {
    if (!this.db || this.initStatus !== 'ready') return [];
    const match = buildFtsQuery(query);
    if (!match) return [];
    try {
      const rows = await this.db.getAllAsync(
        `SELECT f.text AS hit_text, f.version_field, f.book_id, f.chapter, f.verse, f.book_name,
                v.id AS vid
         FROM verses_fts f
         JOIN verses v ON v.book_id = f.book_id AND v.chapter = f.chapter AND v.verse = f.verse
         WHERE verses_fts MATCH ?
         ORDER BY f.book_id, f.chapter, f.verse
         LIMIT ?`,
        [match, limit]
      ) as any[];
      return rows.map((row: any) => ({
        id: row.vid,
        book_id: row.book_id,
        book_name: row.book_name,
        chapter: row.chapter,
        verse: row.verse,
        text: row.hit_text,
        [row.version_field]: row.hit_text,
        versionField: row.version_field,
        versionId: FIELD_TO_VERSION[row.version_field] || '',
      }));
    } catch (error) {
      console.error('[DatabaseService] searchFTS error:', error);
      return [];
    }
  }

  /** Compatibilidad: búsqueda clásica (tzotzil + RV1960) vía FTS5. */
  async searchVerses(query: string): Promise<BibleVerse[]> {
    const hits = await this.searchFTS(query);
    const seen = new Set<string>();
    const out: BibleVerse[] = [];
    for (const hit of hits) {
      const key = `${hit.book_id}:${hit.chapter}:${hit.verse}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const full = await this.getVerse(hit.book_name, hit.chapter, hit.verse);
      if (full) out.push(full);
    }
    return out;
  }

  // ============================================================
  // PROMESAS
  // ============================================================

  async getRandomPromise(): Promise<PromiseEntry | null> {
    try {
      if (!this.db || this.initStatus !== 'ready') return null;
      return await this.db.getFirstAsync(
        'SELECT id, text, image_url FROM promises ORDER BY RANDOM() LIMIT 1'
      ) as PromiseEntry | null;
    } catch (error) {
      console.error('[DatabaseService] getRandomPromise error:', error);
      return null;
    }
  }

  async getAllPromises(): Promise<PromiseEntry[]> {
    try {
      if (!this.db || this.initStatus !== 'ready') return [];
      return await this.db.getAllAsync(
        'SELECT id, text, image_url FROM promises'
      ) as PromiseEntry[];
    } catch (error) {
      console.error('[DatabaseService] getAllPromises error:', error);
      return [];
    }
  }

  // ============================================================
  // IMPORTACIÓN DE PAQUETES (lo usa VersionManager)
  // ============================================================

  /**
   * Importa las filas de un paquete de versión: rellena la columna de la
   * versión en `verses` y agrega sus textos al índice FTS5.
   * rows: [book_id, chapter, verse, text]
   */
  /** Carrera contra reloj: ninguna operación de importación cuelga para siempre. */
  private static async withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`${label}: tiempo agotado tras ${Math.round(ms / 1000)} s`)),
        ms
      );
    });
    try {
      return await Promise.race([promise, timeout]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /**
   * Importa un paquete descargado (<versión>.db ya validado por
   * VersionManager) a bible.db: ATTACH del archivo y volcado en SQL puro
   * dentro de UNA transacción exclusiva.
   *
   * Reemplaza al volcado fila a fila por páginas (importPackRows): aquel
   * hacía ~2 llamadas al puente por versículo en transacciones NO
   * exclusivas — cualquier otra consulta sobre la misma conexión a mitad
   * de la importación la rompía («database is locked» / «no transaction
   * is active») — y borraba el índice FTS de la versión en CADA página,
   * así que al final la búsqueda solo conservaba la última página.
   * Devuelve los versículos importados (filas de `verses` actualizadas).
   *
   * CORRECCIÓN 7.1.6 (cuelgue reportado por el dueño en su iPhone,
   * 16-dic-2026: «6 de 13 preparadas», la preparación nunca terminaba):
   * la versión anterior hacía el ATTACH sobre la conexión principal y
   * luego corría el volcado con `withExclusiveTransactionAsync`. En
   * expo-sqlite 16 esa API ejecuta la transacción en una CONEXIÓN
   * NUEVA (`Transaction.createAsync` abre con `useNewConnection: true`)
   * y ATTACH es por conexión en SQLite: la transacción no veía
   * `pack_import` y TODA importación fallaba en el dispositivo con
   * «no such table: pack_import.pack_verses». (La simulación de
   * escritorio no lo veía: node:sqlite usa una sola conexión, donde
   * ATTACH y transacción sí comparten estado.) Las 6 «preparadas»
   * eran columnas que ya traían texto de instalaciones anteriores;
   * las 7 restantes rebotaban siempre, también con «Reintentar».
   *
   * Arreglo: ATTACH, transacción y DETACH corren sobre UNA MISMA
   * conexión dedicada (useNewConnection), con BEGIN EXCLUSIVE manual,
   * y todo el proceso va envuelto en un timeout duro: la importación
   * termina en éxito o en error declarado, nunca en espera eterna.
   */
  async importPackFile(versionId: string, packFsPath: string): Promise<number> {
    const field = VERSION_FIELDS[versionId];
    if (!field || !this.db || !SQLite) throw new Error(`Versión desconocida: ${versionId}`);
    // ATTACH no puede correr dentro de una transacción: va antes del
    // BEGIN, y el DETACH después del COMMIT. La ruta es del sandbox
    // propio de la app (directorio de SQLite); se escapa por duplicado
    // de comillas.
    const escapedPath = packFsPath.replace(/'/g, "''");
    const work = (async (): Promise<number> => {
      const conn = await SQLite.openDatabaseAsync(
        DatabaseService.DB_NAME, { useNewConnection: true }
      );
      try {
        await conn.execAsync(`ATTACH DATABASE '${escapedPath}' AS pack_import`);
        try {
          await conn.execAsync('BEGIN EXCLUSIVE');
          try {
            // El índice de la versión se limpia UNA vez, no por página.
            await conn.runAsync('DELETE FROM verses_fts WHERE version_field = ?', [field]);
            const upd = await conn.runAsync(
              `UPDATE verses SET ${field} = (
                 SELECT p.text FROM pack_import.pack_verses p
                 WHERE p.book_id = verses.book_id AND p.chapter = verses.chapter AND p.verse = verses.verse
               )
               WHERE EXISTS (
                 SELECT 1 FROM pack_import.pack_verses p
                 WHERE p.book_id = verses.book_id AND p.chapter = verses.chapter AND p.verse = verses.verse
               )`
            );
            // El índice guarda el texto sin apóstrofos, igual que el pipeline.
            await conn.runAsync(
              `INSERT INTO verses_fts (text, version_field, book_id, chapter, verse, book_name)
               SELECT replace(replace(replace(p.text, '''', ''), '’', ''), 'ʼ', ''),
                      ?, p.book_id, p.chapter, p.verse, COALESCE(b.name, '')
               FROM pack_import.pack_verses p
               LEFT JOIN books b ON b.id = p.book_id
               WHERE p.text IS NOT NULL AND trim(p.text) <> ''`,
              [field]
            );
            await conn.execAsync('COMMIT');
            return upd.changes;
          } catch (error) {
            await conn.execAsync('ROLLBACK').catch(() => {});
            throw error;
          }
        } finally {
          await conn.execAsync('DETACH DATABASE pack_import').catch(() => {});
        }
      } finally {
        await conn.closeAsync().catch(() => {});
      }
    })();
    return DatabaseService.withTimeout(work, 120_000, `Importación de ${versionId}`);
  }

  /** Quita una versión importada: limpia su columna y su índice FTS5. */
  async removePack(versionId: string): Promise<void> {
    const field = VERSION_FIELDS[versionId];
    if (!field || !this.db) return;
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync(`UPDATE verses SET ${field} = NULL`);
      await this.db.runAsync('DELETE FROM verses_fts WHERE version_field = ?', [field]);
    });
  }

  async forceUpdate(): Promise<void> {
    console.log('[DatabaseService] forceUpdate: no-op (la base viaja con la app)');
  }

  async close(): Promise<void> {
    try {
      if (this.db) {
        await this.db.closeAsync();
        this.db = null;
        this.initStatus = 'pending';
        this.initPromise = null;
      }
    } catch (error) {
      console.error('[DatabaseService] close error:', error);
    }
  }
}

// Named export (required by BibleService.ts)
export const databaseService = DatabaseService.getInstance();

// Default export
export default DatabaseService;
