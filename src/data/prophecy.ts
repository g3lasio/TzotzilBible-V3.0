/**
 * Líneas de tiempo proféticas (Cronología) — tipos compartidos.
 *
 * Los textos bíblicos se citan de la Reina-Valera 1960 y fueron
 * verificados palabra por palabra contra la columna
 * text_spanish_rv1960 de assets/bible.db de la propia app.
 * Las fechas siguen la interpretación historicista adventista
 * estándar (principio día por año: Ezequiel 4:6; Números 14:34).
 */
import type { ImageSourcePropType } from 'react-native';

export interface ProphecyVerse {
  /** Referencia legible, p. ej. «Daniel 8:14». Tocable: abre el lector. */
  reference: string;
  /** Fragmento citado, textual de la RVR1960. */
  quote: string;
}

export interface ProphecySubEvent {
  yearLabel: string;
  title: string;
  verses: ProphecyVerse[];
  explanation: string;
}

export interface ProphecyEvent {
  id: string;
  /** Año o periodo en grande, p. ej. «457 a.C.» o «538–1798». */
  yearLabel: string;
  /** Detalle de fecha bajo el año, p. ej. «Otoño · decreto de Artajerjes I». */
  period: string;
  title: string;
  image: ImageSourcePropType;
  verses: ProphecyVerse[];
  /** Explicación breve y directa: qué pasó y por qué cumple la profecía. */
  explanation: string;
  /** Nota de cálculo opcional, p. ej. «457 a.C. + 483 años = 27 d.C.». */
  mathNote?: string;
  subEvent?: ProphecySubEvent;
}
