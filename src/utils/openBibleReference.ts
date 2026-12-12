/**
 * openBibleReference — abre una referencia bíblica en el lector (Verses).
 *
 * Las referencias de la Cronología vienen en formatos reales y sucios:
 * «Éxodo 12:1-14» (rango de versículos), «1 Reyes 17-18» (rango de
 * capítulos), «1 Reyes 17-2 Reyes 2» (rango entre libros) o «1 Corintios»
 * (solo el libro). Se resuelve contra la lista de libros de la app con
 * parseReference y, si hace falta, recortando el rango a su inicio.
 */
import { BibleService } from '../services/BibleService';
import { parseReference, normalizeName, ParsedReference } from './reference';

export async function openBibleReference(
  navigation: any,
  reference: string
): Promise<boolean> {
  try {
    const books = await BibleService.getBooks();
    const first = reference.split(/[;,]/)[0].trim();

    let parsed: ParsedReference | null = parseReference(first, books);

    if (!parsed) {
      // Recorta rangos: conserva libro + capítulo (+ versículo inicial).
      const m = first.match(/^(.+?)\s+(\d+)(?:\s*[:.]\s*(\d+))?/);
      if (m) {
        parsed = parseReference(`${m[1]} ${m[2]}${m[3] ? `:${m[3]}` : ''}`, books);
      }
    }

    if (!parsed) {
      // Solo el nombre del libro: abre su capítulo 1.
      const target = normalizeName(first).replace(/ /g, '');
      const book = books.find(
        (b) => normalizeName(b.name).replace(/ /g, '') === target
      );
      if (book) parsed = { book, chapter: 1, verse: null };
    }

    if (!parsed) return false;

    navigation.navigate('MainTabs', {
      screen: 'BibleTab',
      params: {
        screen: 'Verses',
        params: {
          book: parsed.book.name,
          chapter: parsed.chapter,
          initialVerse: parsed.verse ?? undefined,
        },
      },
    });
    return true;
  } catch (error) {
    console.error('Error abriendo referencia:', reference, error);
    return false;
  }
}

/** Texto de tarjeta para compartir un evento de la Cronología. */
export function formatTimelineShareText(event: {
  event: string;
  era: string;
  dateDisplay: string;
  reference: string;
  description: string;
}): string {
  const MAX = 280;
  const desc =
    event.description.length > MAX
      ? `${event.description.slice(0, MAX).trimEnd()}…`
      : event.description;
  return [
    event.event,
    `Cronología Bíblica · ${event.era}`,
    `Fecha: ${event.dateDisplay}`,
    `Referencia: ${event.reference}`,
    '',
    desc,
    '',
    '— Tzotzil Bible',
  ].join('\n');
}
