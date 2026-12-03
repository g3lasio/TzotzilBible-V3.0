/**
 * search.ts — Construcción de consultas FTS5 (Fase 1).
 *
 * El índice `verses_fts` guarda el texto sin apóstrofos y con
 * remove_diacritics, así que aquí las palabras se normalizan igual:
 * «bats'i» y «batsi» encuentran lo mismo, y «corazón» encuentra
 * «corazon». Cada palabra se busca como frase exacta, unidas con AND.
 */

/** Escapa un término para usarlo como frase exacta en FTS5 MATCH. */
export function ftsPhrase(term: string): string {
  return `"${term.replace(/"/g, ' ').trim()}"`;
}

/** Construye una consulta FTS5 segura desde el texto del usuario. */
export function buildFtsQuery(raw: string): string {
  const words = raw
    .replace(/["*^]/g, ' ')
    .replace(/['’ʼ]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  return words.map(ftsPhrase).join(' ');
}
