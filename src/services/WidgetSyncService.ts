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
const DAYS_AHEAD = 8;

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
 * Escribe el archivo compartido con hoy + los próximos días que ya
 * existan en la caché local de devocionales. Se llama en el arranque
 * (App.tsx) y cada vez que MAYORDOMO muestra la tarjeta de hoy.
 */
export async function syncWidgetDevotional(): Promise<boolean> {
  const container = appGroupContainerPath();
  if (!container) return false;
  try {
    const today = await DevocionalService.effectiveToday();
    const months = [today.slice(0, 7), addDaysISO(today, 20).slice(0, 7)];
    const byFecha = new Map<string, DevocionalCard>();
    for (const yyyyMM of [...new Set(months)]) {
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
    await FileSystem.writeAsStringAsync(
      `file://${container}/${WIDGET_FILE}`,
      JSON.stringify(payload)
    );
    reloadWidgets();
    return true;
  } catch (error) {
    console.error('[WidgetSync] error:', error);
    return false;
  }
}

export default syncWidgetDevotional;
