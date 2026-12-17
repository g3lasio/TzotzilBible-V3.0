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
// (data/masters/) y viaja DENTRO de la app con TODO el catálogo: las
// 15 versiones completas según su edición (una columna por versión en
// la tabla ancha `verses`) y los deuterocanónicos de DHH/TLA en tablas
// propias de la misma base. TODO INCLUIDO (decisión del dueño,
// 17-dic-2026): no hay paquetes, descargas ni importaciones en tiempo
// de ejecución — la base nace completa en tiempo de construcción
// (verificada por scripts/data/verify_bundled_db.py) y aquí solo se
// abre y se lee. La búsqueda usa el índice FTS5 `verses_fts`
// («contentless»: solo tokens; unicode61 con remove_diacritics:
// insensible a acentos; los apóstrofos tokenizan como separadores,
// así que "juch' " y "juch" encuentran lo mismo).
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
  /**
   * Nombre del archivo EN EL DISPOSITIVO (el asset sigue llamándose
   * assets/bible.db). Es distinto del histórico a propósito: los
   * teléfonos con ≤7.1.6 guardan una bible.db con columnas importadas
   * a medias por el sistema de paquetes, y SQLiteProvider solo copia
   * el asset si el archivo destino NO existe. Con nombre nuevo, la
   * base completa y verificada llega tal cual a todos los teléfonos;
   * la vieja queda huérfana y nunca se abre. CONVENCIÓN: si una
   * versión futura trae datos nuevos, el nombre en disco cambia otra
   * vez (bible_full2.db, …) en App.tsx y aquí, a la par.
   */
  private static readonly DB_NAME = 'bible_full.db';
  /** Orden de versiones del índice FTS (meta 'fts_version_fields'). */
  private ftsFields: string[] = Object.values(VERSION_FIELDS);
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
      // de SQLite con el nombre en disco vigente; aquí solo se abre.
      this.db = await SQLite.openDatabaseAsync(DatabaseService.DB_NAME);
      const ok = await this.validateDatabase();
      if (!ok) {
        throw new Error('La base de datos incluida no pasó la validación (libros/versículos).');
      }
      // El orden de versiones del FTS lo declara la propia base
      // (meta 'fts_version_fields', escrito por build_data.py); sin la
      // fila se usa el orden canónico de VERSION_FIELDS.
      try {
        const metaRow = await this.db.getFirstAsync(
          "SELECT value FROM meta WHERE key = 'fts_version_fields'"
        ) as { value: string } | null;
        if (metaRow?.value) {
          const fields = metaRow.value.split(',').filter(Boolean);
          if (fields.length === Object.keys(VERSION_FIELDS).length) {
            this.ftsFields = fields;
          }
        }
      } catch { /* meta ilegible: queda el orden canónico */ }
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

  /** Acceso de bajo nivel a la base (lecturas especializadas). */
  getRawDb(): any {
    return this.db;
  }

  // ============================================================
  // CONTEOS DE VERSIONES — la base manda, no AsyncStorage
  // ============================================================

  /**
   * Conteo REAL de versículos con texto por versión: filas de `verses`
   * cuya columna de la versión no es NULL ni vacía. Es LA fuente de
   * verdad del conteo que la app muestra por versión (VersionManager
   * lo usa para la pantalla de versiones); ningún meta guardado
   * sustituye esta consulta. Devuelve {} si la base aún no está lista.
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
   * Búsqueda de texto completo en TODAS las versiones del catálogo
   * (todas viven en la base), insensible a acentos y apóstrofos.
   *
   * El índice es «contentless» (solo tokens, sin segunda copia del
   * texto: duplicarlo costaba +90 MB). Cada fila del índice se
   * identifica por rowid = id_del_versículo*100 + índice_de_la_versión
   * (orden de meta 'fts_version_fields'); aquí se decodifica, se une
   * con `verses` por id y el texto del resultado sale de la columna
   * de la versión en la fila unida.
   */
  async searchFTS(query: string, limit = 100): Promise<SearchHit[]> {
    if (!this.db || this.initStatus !== 'ready') return [];
    const match = buildFtsQuery(query);
    if (!match) return [];
    try {
      const rows = await this.db.getAllAsync(
        `SELECT f.rowid AS frid, v.id AS vid, v.book_id, v.book_name,
                v.chapter, v.verse, ${this.allColumns().split(', ').filter((c) => c.startsWith('text_')).join(', ')}
         FROM verses_fts f
         JOIN verses v ON v.id = f.rowid / 100
         WHERE verses_fts MATCH ?
         ORDER BY v.book_id, v.chapter, v.verse
         LIMIT ?`,
        [match, limit]
      ) as any[];
      return rows.map((row: any) => {
        const field = this.ftsFields[row.frid % 100] || 'text_spanish_rv1960';
        return {
          id: row.vid,
          book_id: row.book_id,
          book_name: row.book_name,
          chapter: row.chapter,
          verse: row.verse,
          text: row[field] || '',
          [field]: row[field] || '',
          versionField: field,
          versionId: FIELD_TO_VERSION[field] || '',
        };
      });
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
  // DEUTEROCANÓNICOS (tablas deutero_* de la MISMA base)
  // ============================================================

  /** Libros deuterocanónicos que la edición de una versión incluye. */
  async getDeuteroBooks(versionId: string): Promise<{ id: number; name: string; chapters_count: number }[]> {
    if (!this.db || this.initStatus !== 'ready') return [];
    try {
      return await this.db.getAllAsync(
        'SELECT id, name, chapters_count FROM deutero_books WHERE version_id = ? ORDER BY id',
        [versionId]
      ) as { id: number; name: string; chapters_count: number }[];
    } catch (error) {
      console.error('[DatabaseService] getDeuteroBooks error:', error);
      return [];
    }
  }

  /** Versículos deuterocanónicos de un capítulo. */
  async getDeuteroVerses(
    versionId: string, bookId: number, chapter: number
  ): Promise<{ verse: number; text: string }[]> {
    if (!this.db || this.initStatus !== 'ready') return [];
    try {
      return await this.db.getAllAsync(
        'SELECT verse, text FROM deutero_verses WHERE version_id = ? AND book_id = ? AND chapter = ? ORDER BY verse',
        [versionId, bookId, chapter]
      ) as { verse: number; text: string }[];
    } catch (error) {
      console.error('[DatabaseService] getDeuteroVerses error:', error);
      return [];
    }
  }

  /** ¿La edición de la versión trae deuterocanónicos en la base? */
  async hasDeutero(versionId: string): Promise<boolean> {
    if (!this.db || this.initStatus !== 'ready') return false;
    try {
      const row = await this.db.getFirstAsync(
        'SELECT COUNT(*) AS n FROM deutero_books WHERE version_id = ?',
        [versionId]
      ) as { n: number } | null;
      return (row?.n ?? 0) > 0;
    } catch {
      return false;
    }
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
