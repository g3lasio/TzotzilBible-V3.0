/**
 * DeuteroService — Libros deuterocanónicos (bloque E).
 *
 * Los deuterocanónicos NO forman parte del canon de 66: viven en
 * tablas propias (deutero_books / deutero_verses) DENTRO de la misma
 * bible.db, una fila por versión cuya edición los incluye (DHH y TLA
 * en las suyas). TODO INCLUIDO (17-dic-2026): antes viajaban como
 * paquetes .db separados que el teléfono copiaba y validaba al
 * primer uso; ahora nacen en la base en tiempo de construcción
 * (scripts/data/build_data.py) y este servicio solo lee. Sin
 * descargas, sin copias, sin preparación.
 */
import { Platform } from 'react-native';
import { databaseService } from './DatabaseService';

export interface DeuteroBook {
  id: number;
  name: string;
  chapters_count: number;
}

export interface DeuteroVerse {
  verse: number;
  text: string;
}

/** Versiones cuya edición incluye deuterocanónicos en la base. */
const DEUTERO_VERSION_IDS = ['dhh', 'tla'];

class DeuteroServiceClass {
  async initialize(): Promise<void> {
    // Nada que preparar: los datos ya viven en bible.db.
  }

  /** ¿La edición de la versión incluye deuterocanónicos? */
  hasBundledPack(versionId: string): boolean {
    return DEUTERO_VERSION_IDS.includes(versionId);
  }

  /**
   * ¿El módulo de esta versión está disponible? Siempre que su
   * edición lo incluye y la base abrió: viene dentro de la app.
   * (Nombre histórico conservado por compatibilidad.)
   */
  isDownloaded(versionId: string): boolean {
    return this.hasBundledPack(versionId)
      && Platform.OS !== 'web'
      && databaseService.isReady();
  }

  /**
   * Compatibilidad: antes «preparaba» el paquete incluido copiándolo
   * al directorio de SQLite. Ya no hay nada que preparar — devuelve
   * si la edición trae deuterocanónicos.
   */
  async ensureBundled(versionId: string): Promise<boolean> {
    return this.isDownloaded(versionId);
  }

  /** Nombre histórico `download` conservado por compatibilidad. */
  async download(
    versionId: string,
    onProgress?: (progress: number, error?: string) => void
  ): Promise<boolean> {
    const ok = this.isDownloaded(versionId);
    onProgress?.(ok ? 100 : 0, ok ? undefined : 'Esta versión no incluye libros deuterocanónicos.');
    return ok;
  }

  async getBooks(versionId: string): Promise<DeuteroBook[]> {
    if (Platform.OS === 'web') return [];
    return databaseService.getDeuteroBooks(versionId);
  }

  async getVerses(
    versionId: string, bookId: number, chapter: number
  ): Promise<DeuteroVerse[]> {
    if (Platform.OS === 'web') return [];
    return databaseService.getDeuteroVerses(versionId, bookId, chapter);
  }
}

export const deuteroService = new DeuteroServiceClass();
export default DeuteroServiceClass;
