import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ============================================================
// UserDataService — datos del usuario (Fase 1): marcadores,
// historial de lectura y posición «continuar leyendo».
// Vive en su PROPIA base (userdata.db) para que actualizar la
// base bíblica nunca borre lo del usuario. En web usa
// AsyncStorage con las mismas claves lógicas.
// ============================================================

let SQLite: typeof import('expo-sqlite') | null = null;
if (Platform.OS !== 'web') {
  SQLite = require('expo-sqlite');
}

export interface Bookmark {
  id: number;
  book_id: number;
  book_name: string;
  chapter: number;
  verse: number;
  version_id: string;
  text: string;
  created_at: number;
}

export interface HistoryEntry {
  id: number;
  book_id: number;
  book_name: string;
  chapter: number;
  verse: number;
  viewed_at: number;
}

export interface LastPosition {
  book_id: number;
  book_name: string;
  chapter: number;
  verse: number;
  updated_at: number;
}

const WEB_BOOKMARKS_KEY = 'userdata_bookmarks';
const WEB_HISTORY_KEY = 'userdata_history';
const WEB_POSITION_KEY = 'userdata_last_position';

class UserDataService {
  private db: any = null;
  private initPromise: Promise<void> | null = null;

  private async ensureDb(): Promise<any> {
    if (Platform.OS === 'web' || !SQLite) return null;
    if (this.db) return this.db;
    if (!this.initPromise) {
      this.initPromise = (async () => {
        this.db = await SQLite!.openDatabaseAsync('userdata.db');
        await this.db.execAsync(`
          CREATE TABLE IF NOT EXISTS bookmarks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            book_id INTEGER, book_name TEXT, chapter INTEGER, verse INTEGER,
            version_id TEXT, text TEXT, created_at INTEGER
          );
          CREATE UNIQUE INDEX IF NOT EXISTS idx_bookmark_ref
            ON bookmarks(book_id, chapter, verse, version_id);
          CREATE TABLE IF NOT EXISTS history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            book_id INTEGER, book_name TEXT, chapter INTEGER, verse INTEGER,
            viewed_at INTEGER
          );
          CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT);
        `);
      })();
    }
    await this.initPromise;
    return this.db;
  }

  // ---------- Marcadores ----------

  async addBookmark(b: Omit<Bookmark, 'id' | 'created_at'>): Promise<void> {
    const db = await this.ensureDb();
    const created = Date.now();
    if (db) {
      await db.runAsync(
        `INSERT OR REPLACE INTO bookmarks (book_id, book_name, chapter, verse, version_id, text, created_at)
         VALUES (?,?,?,?,?,?,?)`,
        [b.book_id, b.book_name, b.chapter, b.verse, b.version_id, b.text, created]
      );
      return;
    }
    const list = await this.listBookmarks();
    const filtered = list.filter(
      (x) => !(x.book_id === b.book_id && x.chapter === b.chapter && x.verse === b.verse && x.version_id === b.version_id)
    );
    filtered.unshift({ ...b, id: created, created_at: created });
    await AsyncStorage.setItem(WEB_BOOKMARKS_KEY, JSON.stringify(filtered));
  }

  async removeBookmark(book_id: number, chapter: number, verse: number, version_id: string): Promise<void> {
    const db = await this.ensureDb();
    if (db) {
      await db.runAsync(
        'DELETE FROM bookmarks WHERE book_id = ? AND chapter = ? AND verse = ? AND version_id = ?',
        [book_id, chapter, verse, version_id]
      );
      return;
    }
    const list = await this.listBookmarks();
    await AsyncStorage.setItem(
      WEB_BOOKMARKS_KEY,
      JSON.stringify(list.filter(
        (x) => !(x.book_id === book_id && x.chapter === chapter && x.verse === verse && x.version_id === version_id)
      ))
    );
  }

  async isBookmarked(book_id: number, chapter: number, verse: number, version_id: string): Promise<boolean> {
    const db = await this.ensureDb();
    if (db) {
      const row = await db.getFirstAsync(
        'SELECT id FROM bookmarks WHERE book_id = ? AND chapter = ? AND verse = ? AND version_id = ?',
        [book_id, chapter, verse, version_id]
      );
      return !!row;
    }
    const list = await this.listBookmarks();
    return list.some(
      (x) => x.book_id === book_id && x.chapter === chapter && x.verse === verse && x.version_id === version_id
    );
  }

  async listBookmarks(): Promise<Bookmark[]> {
    const db = await this.ensureDb();
    if (db) {
      return await db.getAllAsync('SELECT * FROM bookmarks ORDER BY created_at DESC') as Bookmark[];
    }
    const raw = await AsyncStorage.getItem(WEB_BOOKMARKS_KEY);
    return raw ? (JSON.parse(raw) as Bookmark[]) : [];
  }

  // ---------- Historial ----------

  async recordHistory(e: Omit<HistoryEntry, 'id' | 'viewed_at'>): Promise<void> {
    const db = await this.ensureDb();
    const now = Date.now();
    if (db) {
      await db.runAsync(
        'INSERT INTO history (book_id, book_name, chapter, verse, viewed_at) VALUES (?,?,?,?,?)',
        [e.book_id, e.book_name, e.chapter, e.verse, now]
      );
      // Conserva solo los últimos 500 registros.
      await db.runAsync(
        'DELETE FROM history WHERE id NOT IN (SELECT id FROM history ORDER BY viewed_at DESC LIMIT 500)'
      );
      return;
    }
    const list = await this.listHistory();
    list.unshift({ ...e, id: now, viewed_at: now });
    await AsyncStorage.setItem(WEB_HISTORY_KEY, JSON.stringify(list.slice(0, 500)));
  }

  async listHistory(limit = 200): Promise<HistoryEntry[]> {
    const db = await this.ensureDb();
    if (db) {
      return await db.getAllAsync(
        'SELECT * FROM history ORDER BY viewed_at DESC LIMIT ?', [limit]
      ) as HistoryEntry[];
    }
    const raw = await AsyncStorage.getItem(WEB_HISTORY_KEY);
    const list = raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
    return list.slice(0, limit);
  }

  async clearHistory(): Promise<void> {
    const db = await this.ensureDb();
    if (db) {
      await db.runAsync('DELETE FROM history');
      return;
    }
    await AsyncStorage.removeItem(WEB_HISTORY_KEY);
  }

  // ---------- Continuar leyendo / progreso ----------

  async setLastPosition(p: Omit<LastPosition, 'updated_at'>): Promise<void> {
    const db = await this.ensureDb();
    const value = JSON.stringify({ ...p, updated_at: Date.now() });
    if (db) {
      await db.runAsync(
        'INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)',
        ['last_position', value]
      );
      return;
    }
    await AsyncStorage.setItem(WEB_POSITION_KEY, value);
  }

  async getLastPosition(): Promise<LastPosition | null> {
    const db = await this.ensureDb();
    if (db) {
      const row = await db.getFirstAsync(
        'SELECT value FROM kv WHERE key = ?', ['last_position']
      ) as { value: string } | null;
      return row ? (JSON.parse(row.value) as LastPosition) : null;
    }
    const raw = await AsyncStorage.getItem(WEB_POSITION_KEY);
    return raw ? (JSON.parse(raw) as LastPosition) : null;
  }

  /** Capítulos distintos leídos (para «Mi progreso» en Inicio). */
  async countChaptersRead(): Promise<number> {
    const list = await this.listHistory(500);
    return new Set(list.map((h) => `${h.book_id}:${h.chapter}`)).size;
  }
}

export const userDataService = new UserDataService();
export default userDataService;
