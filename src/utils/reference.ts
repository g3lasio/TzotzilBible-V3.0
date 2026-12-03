/**
 * reference.ts — Salto por referencia bíblica (Fase 1).
 *
 * Reconoce textos como «Juan 3:16», «Génesis 1:1», «Salmos 23» o
 * «1 Corintios 13:4» y los resuelve contra la lista de libros de la app.
 * La comparación de nombres ignora acentos y mayúsculas.
 */

export interface BookLike {
  id: number;
  name: string;
}

export interface ParsedReference {
  book: BookLike;
  chapter: number;
  verse: number | null;
}

const ABBREVIATIONS: Record<string, string> = {
  gn: 'Génesis', gen: 'Génesis', ex: 'Éxodo', lv: 'Levítico', nm: 'Números',
  dt: 'Deuteronomio', jos: 'Josué', jue: 'Jueces', sal: 'Salmos', pr: 'Proverbios',
  ec: 'Eclesiastés', cnt: 'Cantares', is: 'Isaías', jer: 'Jeremías',
  ez: 'Ezequiel', dn: 'Daniel', mt: 'Mateo', mc: 'Marcos', lc: 'Lucas',
  jn: 'Juan', hch: 'Hechos', rom: 'Romanos', '1co': '1 Corintios',
  '2co': '2 Corintios', ga: 'Gálatas', ef: 'Efesios', fil: 'Filipenses',
  col: 'Colosenses', '1ts': '1 Tesalonicenses', '2ts': '2 Tesalonicenses',
  '1ti': '1 Timoteo', '2ti': '2 Timoteo', heb: 'Hebreos', stg: 'Santiago',
  '1p': '1 Pedro', '2p': '2 Pedro', '1jn': '1 Juan', ap: 'Apocalipsis',
};

export function normalizeName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Intenta interpretar `input` como referencia. Devuelve null si no calza
 * con ningún libro conocido (en ese caso el texto se trata como búsqueda).
 */
export function parseReference(input: string, books: BookLike[]): ParsedReference | null {
  const m = input.trim().match(/^(.+?)\s+(\d+)(?:\s*[:.]\s*(\d+))?\s*$/);
  if (!m) return null;
  const rawBook = normalizeName(m[1]).replace(/ /g, '');
  const chapter = parseInt(m[2], 10);
  const verse = m[3] ? parseInt(m[3], 10) : null;
  if (!chapter || chapter < 1 || chapter > 150) return null;

  const byNormalized = new Map<string, BookLike>();
  for (const b of books) {
    byNormalized.set(normalizeName(b.name).replace(/ /g, ''), b);
  }
  const direct = byNormalized.get(rawBook);
  if (direct) return { book: direct, chapter, verse };

  const expanded = ABBREVIATIONS[rawBook];
  if (expanded) {
    const found = byNormalized.get(normalizeName(expanded).replace(/ /g, ''));
    if (found) return { book: found, chapter, verse };
  }
  // Coincidencia por prefijo («corint» no; «1 corintios» sí tras normalizar)
  for (const [key, book] of byNormalized.entries()) {
    if (key.startsWith(rawBook) && rawBook.length >= 4) {
      return { book, chapter, verse };
    }
  }
  return null;
}
