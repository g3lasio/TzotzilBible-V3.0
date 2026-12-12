/**
 * WebBibleService - Web-specific Bible data service
 *
 * FASE 1 (pipeline único): ya NO se importa ningún JSON gigante en el
 * bundle. La vista web descarga `all_verses_slim.json` (tzotzil + RV1960),
 * generado por scripts/data/build_data.py y servido junto a los paquetes
 * de versiones (EXPO_PUBLIC_BIBLE_DATA_URL o el backend configurado).
 * Las apps de tienda (Android/iOS) usan SQLite y no pasan por aquí.
 */

import { BibleVerse, Book } from '../types/bible';
import { versionManager } from './VersionManager';
import { SECONDARY_VERSIONS } from '../constants/bibleVersions';
import { BACKEND_URL } from '../config';

const getSlimDataUrl = (): string => {
  const base = process.env.EXPO_PUBLIC_BIBLE_DATA_URL || BACKEND_URL;
  return `${base.replace(/\/$/, '')}/all_verses_slim.json`;
};

let allVerses: any[] | null = null;
let isLoading = false;
let loadPromise: Promise<void> | null = null;
// Separate promise for VersionManager initialization so it can be
// awaited independently from the verses-loading promise.
let versionManagerInitPromise: Promise<void> | null = null;

async function ensureVersionManagerReady(): Promise<void> {
  if (versionManagerInitPromise) return versionManagerInitPromise;
  versionManagerInitPromise = versionManager.initialize().then(() => {
    console.log(`[WebBible] VersionManager ready, ${versionManager.getDownloadedVersions().length} versions downloaded`);
  });
  return versionManagerInitPromise;
}

async function loadVerses(): Promise<void> {
  if (allVerses !== null) {
    // Verses already loaded — still ensure versionManager is ready
    // (fixes race condition when getBooks/getChapters ran first)
    await ensureVersionManagerReady();
    return;
  }
  if (loadPromise) return loadPromise;
  
  isLoading = true;
  loadPromise = (async () => {
    try {
      const response = await fetch(getSlimDataUrl());
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} al descargar los datos web`);
      }
      const parsed = await response.json();
      if (!Array.isArray(parsed)) {
        throw new Error('Los datos web no tienen el formato esperado (no es una lista)');
      }
      allVerses = parsed;
      console.log(`[WebBible] Loaded ${allVerses?.length || 0} base verses`);
      
      // Initialize VersionManager for on-demand versions
      await ensureVersionManagerReady();
    } catch (error) {
      console.error('[WebBible] Error loading verses JSON:', error);
      // NO cachear el fallo: si allVerses quedara en [], toda la sesión
      // quedaría sin Biblia y ningún reintento podría recuperarla. Se
      // deja en null para que la próxima llamada vuelva a descargar.
      allVerses = null;
      loadPromise = null;
    } finally {
      isLoading = false;
    }
  })();
  
  return loadPromise;
}

// Build version field map dynamically from SECONDARY_VERSIONS
const VERSION_FIELD_MAP: Record<string, string> = {};
const ON_DEMAND_VERSIONS: string[] = [];

for (const ver of SECONDARY_VERSIONS) {
  if (ver.isDownloadable) {
    VERSION_FIELD_MAP[ver.id] = ver.textField;
    ON_DEMAND_VERSIONS.push(ver.id);
  }
}

/**
 * Build a BibleVerse object from raw verse data, including all version fields
 * Ensures all fields are defined (empty string if missing) to prevent undefined access
 */
function buildBibleVerse(v: any): BibleVerse {
  const result: any = {
    id: v.id,
    book_id: v.book_id,
    chapter: v.chapter,
    verse: v.verse,
    text: v.text_spanish_rv1960 || '',
    text_tzotzil: v.text_tzotzil || '',
    book_name: v.book_name,
    text_spanish_rv1960: v.text_spanish_rv1960 || '',
  };

  // Add all version-specific text fields with safe fallback
  for (const ver of SECONDARY_VERSIONS) {
    const field = ver.textField;
    // Ensure field is always a string, never undefined
    result[field] = (v[field] !== undefined && v[field] !== null) ? v[field] : '';
  }

  return result as BibleVerse;
}

export class WebBibleService {
  static async initialize(): Promise<boolean> {
    await loadVerses();
    return allVerses !== null && allVerses.length > 0;
  }

  static isReady(): boolean {
    return allVerses !== null && allVerses.length > 0;
  }

  static async getBooks(): Promise<Book[]> {
    await loadVerses();
    if (!allVerses) return [];
    
    const bookMap = new Map<string, { book_id: number; chapters: Set<number> }>();
    
    for (const verse of allVerses) {
      if (!bookMap.has(verse.book_name)) {
        bookMap.set(verse.book_name, { book_id: verse.book_id, chapters: new Set() });
      }
      bookMap.get(verse.book_name)!.chapters.add(verse.chapter);
    }
    
    const books: Book[] = [];
    bookMap.forEach((data, name) => {
      books.push({
        id: data.book_id,
        name: name,
        book_number: data.book_id,
        testament: data.book_id <= 39 ? 'old' : 'new',
        chapters: data.chapters.size
      });
    });
    
    return books.sort((a, b) => a.book_number - b.book_number);
  }

  static async getChaptersCount(bookName: string): Promise<number[]> {
    await loadVerses();
    if (!allVerses) return [];
    
    const chapters = new Set<number>();
    for (const verse of allVerses) {
      if (verse.book_name === bookName) {
        chapters.add(verse.chapter);
      }
    }
    
    return Array.from(chapters).sort((a, b) => a - b);
  }

  /**
   * Get verses for a specific book and chapter
   * 
   * FIX: Changed to batch-load chapter data from downloaded versions
   * instead of enriching each verse individually to avoid race conditions.
   */
  static async getVerses(bookName: string, chapter: number): Promise<BibleVerse[]> {
    await loadVerses();
    if (!allVerses) return [];
    
    // Get base verses (Tzotzil + RV1960)
    const filtered = allVerses.filter(v => v.book_name === bookName && v.chapter === chapter);
    
    // Create a mutable copy of each verse for enrichment
    const enrichedVerses = filtered.map(v => ({ ...v }));
    
    // Batch-load chapter data for each downloaded version
    for (const versionId of ON_DEMAND_VERSIONS) {
      if (versionManager.isVersionDownloaded(versionId)) {
        try {
          console.log(`[WebBible] Loading ${versionId} for ${bookName} ${chapter}`);
          
          // Load entire chapter at once (single call to loadVersionIntoCache)
          const chapterVerses = await versionManager.getChapterVerses(versionId, bookName, chapter);
          const fieldName = VERSION_FIELD_MAP[versionId];
          
          console.log(`[WebBible] Loaded ${chapterVerses.size} verses from ${versionId}`);
          
          // Merge into enriched verses
          for (const verse of enrichedVerses) {
            const text = chapterVerses.get(verse.verse);
            if (text && text.trim()) {
              verse[fieldName] = text;
            }
          }
        } catch (error) {
          console.error(`[WebBible] Error loading ${versionId} for ${bookName} ${chapter}:`, error);
        }
      }
    }
    
    return enrichedVerses.map(v => buildBibleVerse(v)).sort((a, b) => a.verse - b.verse);
  }

  static async searchVerses(query: string): Promise<BibleVerse[]> {
    await loadVerses();
    if (!allVerses) return [];
    
    const lowerQuery = query.toLowerCase();
    const results = allVerses
      .filter(v => 
        v.text_spanish_rv1960?.toLowerCase().includes(lowerQuery) ||
        v.text_tzotzil?.toLowerCase().includes(lowerQuery)
      )
      .slice(0, 100)
      .map(v => buildBibleVerse(v));
    
    return results;
  }

  static async getVerse(bookName: string, chapter: number, verse: number): Promise<BibleVerse | null> {
    await loadVerses();
    if (!allVerses) return null;
    
    const found = allVerses.find(v => 
      v.book_name === bookName && 
      v.chapter === chapter && 
      v.verse === verse
    );
    
    if (!found) return null;
    return buildBibleVerse(found);
  }
}
