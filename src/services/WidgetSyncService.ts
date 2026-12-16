/**
 * WidgetSyncService — alimenta el widget iOS de MAYORDOMO (7.1.4).
 *
 * La app escribe `devocional-widget.json` en el contenedor del App
 * Group `group.com.chyrris.tzotzilbible` con los devocionales de hoy y
 * los próximos días (desde la caché de meses de DevocionalService, sin
 * red extra). El widget (targets/mayordomo-widget, WidgetKit/SwiftUI)
 * lee ese archivo en su proveedor de línea de tiempo y crea una
 * entrada por día a medianoche.
 *
 * REGLA DEL DUEÑO: la línea de pantalla bloqueada usa SOLO el texto en
 * español de la NVI. Por eso `lockTexto` NO se toma de la tarjeta (su
 * versión no está garantizada): se busca el mismo pasaje en la columna
 * NVI de la base local incluida. Si el pasaje no se puede resolver, el
 * campo se omite y el widget cae a su versículo NVI de respaldo.
 *
 * En Android/web no hay widget: todo este servicio es un no-op.
 */
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { requireNativeModule } from 'expo-modules-core';
import DevocionalService, {
  DevocionalCard, localTodayISO, addDaysISO,
} from './DevocionalService';
import { databaseService } from './DatabaseService';
import { BibleService } from './BibleService';
import { parseReference } from '../utils/reference';

export const APP_GROUP_ID = 'group.com.chyrris.tzotzilbible';
const WIDGET_FILE = 'devocional-widget.json';
// 30 días de pista (7.1.5): el widget rota solo el versículo correcto
// cada medianoche durante un mes sin que la app se abra. El payload
// completo pesa ~20 KB (30 días × ~650 B), sin problema para el
// contenedor compartido ni para la decodificación del widget.
const DAYS_AHEAD = 30;

export interface WidgetDevocionalDay {
  fecha: string;
  tema: string;
  versiculoTexto: string;
  versiculoReferencia: string;
  leccion: string;
  lockTexto?: string;
  lockReferencia?: string;
}

function appGroupContainerPath(): string | null {
  if (Platform.OS !== 'ios') return null;
  try {
    const mod = requireNativeModule('AppGroupBridge');
    return (mod.containerPath(APP_GROUP_ID) as string | null) ?? null;
  } catch {
    return null;
  }
}

function reloadWidgets(): void {
  if (Platform.OS !== 'ios') return;
  try {
    const mod = requireNativeModule('AppGroupBridge');
    mod.reloadAllWidgets();
  } catch { /* el widget se refresca solo en su próxima línea de tiempo */ }
}

/** Una línea corta para la pantalla bloqueada, cortada en palabra. */
function oneLine(text: string, max = 118): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 40 ? lastSpace : max)}…`;
}

/** Texto del pasaje de la tarjeta en la NVI (base local), o null. */
async function nviTextFor(card: DevocionalCard): Promise<{ texto: string; referencia: string } | null> {
  try {
    const books = await BibleService.getBooks();
    const parsed = parseReference(card.versiculo_referencia, books as any);
    if (!parsed) return null;
    const verse = parsed.verse ?? 1;
    const text = await databaseService.getVerseInVersion(
      'nvi', parsed.book.name, parsed.chapter, verse
    );
    if (!text) return null;
    return {
      texto: oneLine(text),
      referencia: `${parsed.book.name} ${parsed.chapter}:${verse} · NVI`,
    };
  } catch {
    return null;
  }
}

async function buildDay(card: DevocionalCard): Promise<WidgetDevocionalDay> {
  const day: WidgetDevocionalDay = {
    fecha: card.fecha,
    tema: card.semana_tema || 'MAYORDOMO',
    versiculoTexto: card.versiculo_texto,
    versiculoReferencia: card.versiculo_referencia,
    leccion: card.leccion || '',
  };
  const nvi = await nviTextFor(card);
  if (nvi) {
    day.lockTexto = nvi.texto;
    day.lockReferencia = nvi.referencia;
  }
  return day;
}

/**
 * Escribe el archivo compartido con hoy + los próximos 29 días que ya
 * existan en la caché local de devocionales (30 días de pista para el
 * widget). Se llama en el arranque (App.tsx) y cada vez que MAYORDOMO
 * muestra la tarjeta de hoy.
 */
export async function syncWidgetDevotional(): Promise<boolean> {
  const container = appGroupContainerPath();
  if (!container) return false;
  try {
    const today = await DevocionalService.effectiveToday();
    // Todos los meses que toca la ventana de 30 días (pueden ser 3:
    // p. ej. 31-ene → 1-mar). Se muestrea cada semana + el último día.
    const months = new Set<string>();
    for (let off = 0; off < DAYS_AHEAD; off += 7) {
      months.add(addDaysISO(today, off).slice(0, 7));
    }
    months.add(addDaysISO(today, DAYS_AHEAD - 1).slice(0, 7));
    const byFecha = new Map<string, DevocionalCard>();
    for (const yyyyMM of months) {
      const cards = await DevocionalService.getMonthCards(yyyyMM).catch(() => [] as DevocionalCard[]);
      for (const c of cards) byFecha.set(c.fecha, c);
    }
    const fechas = [...byFecha.keys()]
      .filter((f) => f >= today)
      .sort()
      .slice(0, DAYS_AHEAD);
    if (fechas.length === 0) return false;

    const days: WidgetDevocionalDay[] = [];
    for (const f of fechas) {
      days.push(await buildDay(byFecha.get(f)!));
    }
    const payload = {
      updatedAt: new Date().toISOString(),
      generatedFor: localTodayISO(),
      days,
    };
    const fileUri = `file://${container}/${WIDGET_FILE}`;
    await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(payload));
    // Lectura de vuelta: el widget decodifica exactamente este JSON
    // (WidgetPayload en Swift); si no parsea o no trae los mismos
    // días, la sincronía no se da por buena.
    try {
      const back = JSON.parse(await FileSystem.readAsStringAsync(fileUri));
      if (!Array.isArray(back?.days) || back.days.length !== days.length) {
        console.error('[WidgetSync] lectura de vuelta no coincide:', back?.days?.length, 'vs', days.length);
        return false;
      }
    } catch { /* la escritura ya quedó; el widget cae a su respaldo si algo falla */ }
    reloadWidgets();
    return true;
  } catch (error) {
    console.error('[WidgetSync] error:', error);
    return false;
  }
}

export default syncWidgetDevotional;
