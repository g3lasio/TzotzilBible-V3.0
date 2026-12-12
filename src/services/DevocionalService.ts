/**
 * DevocionalService — MAYORDOMO, el devocional del empresario.
 *
 * El contenido vive en el backend (server.js): GET /api/devocional/hoy,
 * /api/devocional/:fecha y /api/devocional/mes/:anio-:mes. La app solo
 * pinta; corregir una tarjeta es editar el JSON del servidor.
 *
 * Estrategia de datos:
 * - «Hoy» lo define el SERVIDOR (America/Los_Angeles): se guarda la última
 *   fecha conocida del servidor y esa manda para desbloquear días. Sin
 *   conexión se usa la caché del mes + la fecha local del dispositivo.
 * - Caché por mes en AsyncStorage (devocional_mes_YYYY-MM): con el mes
 *   precargado la sección funciona sin internet.
 * - Racha: fechas leídas guardadas en local (devocional_read_dates).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getBackendUrl } from '../config';

export interface DevocionalCard {
  fecha: string; // YYYY-MM-DD
  dia: number;
  mes: number;
  semana_tema: string;
  semana_subtitulo: string;
  versiculo_texto: string;
  versiculo_referencia: string;
  pasaje_url: string;
  leccion: string;
  fondo: string; // ruta relativa: /devocional-fondos/fondo-MM-NN.webp
  /** true cuando el servidor la manda como ADELANTO fuera del año (antes del 1-ene-2027 o tras el cierre). */
  preview?: boolean;
}

export const DEVOCIONAL_FIRST_DATE = '2027-01-01';
export const DEVOCIONAL_LAST_DATE = '2027-12-31';

const KEY_SERVER_TODAY = 'devocional_server_today';
const KEY_READ_DATES = 'devocional_read_dates';
const monthKey = (yyyyMM: string) => `devocional_mes_${yyyyMM}`;

const FETCH_TIMEOUT_MS = 6000;

/** URL base del backend; EXPO_PUBLIC_API_URL permite apuntar a un backend local en pruebas. */
export function devocionalBaseUrl(): string {
  const override = (process.env as any)?.EXPO_PUBLIC_API_URL as string | undefined;
  return (override || getBackendUrl()).replace(/\/+$/, '');
}

export function fondoUrl(card: DevocionalCard): string {
  if (!card.fondo) return '';
  if (/^https?:\/\//.test(card.fondo)) return card.fondo;
  return `${devocionalBaseUrl()}${card.fondo}`;
}

/** Fecha local del dispositivo en formato YYYY-MM-DD. */
export function localTodayISO(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(fecha: string, days: number): string {
  const [y, m, d] = fecha.split('-').map(Number);
  const date = new Date(y, m - 1, d + days);
  return localTodayISO(date);
}

async function fetchJSON(path: string): Promise<any | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const res = await fetch(`${devocionalBaseUrl()}${path}`, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function readMonthCache(yyyyMM: string): Promise<DevocionalCard[]> {
  try {
    const raw = await AsyncStorage.getItem(monthKey(yyyyMM));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeMonthCache(yyyyMM: string, cards: DevocionalCard[]): Promise<void> {
  try {
    await AsyncStorage.setItem(monthKey(yyyyMM), JSON.stringify(cards));
  } catch { /* caché best-effort */ }
}

async function mergeIntoMonthCache(card: DevocionalCard): Promise<void> {
  const yyyyMM = card.fecha.slice(0, 7);
  const existing = await readMonthCache(yyyyMM);
  const map = new Map(existing.map((c) => [c.fecha, c]));
  map.set(card.fecha, card);
  const merged = [...map.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
  await writeMonthCache(yyyyMM, merged);
}

class DevocionalService {
  /** Última fecha «hoy» conocida del servidor (o la local si nunca respondió). */
  async effectiveToday(): Promise<string> {
    try {
      const serverToday = await AsyncStorage.getItem(KEY_SERVER_TODAY);
      if (serverToday) return serverToday;
    } catch { /* sigue con la local */ }
    return localTodayISO();
  }

  /**
   * Tarjeta de hoy según el servidor. Si el servidor no responde, cae a la
   * caché del mes de la fecha efectiva conocida.
   */
  async fetchHoy(): Promise<DevocionalCard | null> {
    const json = await fetchJSON('/api/devocional/hoy');
    if (json?.success && json.tarjeta) {
      const card = json.tarjeta as DevocionalCard;
      try { await AsyncStorage.setItem(KEY_SERVER_TODAY, card.fecha); } catch { /* noop */ }
      await mergeIntoMonthCache(card);
      // Precarga el mes completo para trabajar sin internet.
      this.getMonthCards(card.fecha.slice(0, 7)).catch(() => {});
      return card;
    }
    const today = await this.effectiveToday();
    return this.getCard(today, { allowNetwork: false });
  }

  /** Tarjetas de un mes (YYYY-MM): caché primero, red si la caché está vacía. */
  async getMonthCards(yyyyMM: string): Promise<DevocionalCard[]> {
    const cached = await readMonthCache(yyyyMM);
    if (cached.length > 0) {
      // Refresco en segundo plano para recoger correcciones del backend.
      fetchJSON(`/api/devocional/mes/${yyyyMM}`).then((json) => {
        if (json?.success && Array.isArray(json.tarjetas)) {
          writeMonthCache(yyyyMM, json.tarjetas).catch(() => {});
        }
      }).catch(() => {});
      return cached;
    }
    const json = await fetchJSON(`/api/devocional/mes/${yyyyMM}`);
    if (json?.success && Array.isArray(json.tarjetas)) {
      const cards = json.tarjetas as DevocionalCard[];
      await writeMonthCache(yyyyMM, cards);
      return cards;
    }
    return [];
  }

  /** Una tarjeta por fecha: caché del mes → red (mes o fecha directa). */
  async getCard(fecha: string, opts: { allowNetwork?: boolean } = {}): Promise<DevocionalCard | null> {
    const allowNetwork = opts.allowNetwork !== false;
    const monthCards = await readMonthCache(fecha.slice(0, 7));
    const fromCache = monthCards.find((c) => c.fecha === fecha);
    if (fromCache) return fromCache;
    if (!allowNetwork) return null;

    const fetchedMonth = await this.getMonthCards(fecha.slice(0, 7));
    const fromMonth = fetchedMonth.find((c) => c.fecha === fecha);
    if (fromMonth) return fromMonth;

    const json = await fetchJSON(`/api/devocional/${fecha}`);
    if (json?.success && json.tarjeta) {
      const card = json.tarjeta as DevocionalCard;
      await mergeIntoMonthCache(card);
      return card;
    }
    return null;
  }

  /** Un día está desbloqueado si ya llegó (según la fecha efectiva) y existe en el año. */
  async isUnlocked(fecha: string): Promise<boolean> {
    if (fecha < DEVOCIONAL_FIRST_DATE || fecha > DEVOCIONAL_LAST_DATE) return false;
    const today = await this.effectiveToday();
    return fecha <= today;
  }

  // ─── Racha de días leídos ────────────────────────────────────────────────

  async getReadDates(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem(KEY_READ_DATES);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async markRead(fecha: string): Promise<void> {
    const dates = await this.getReadDates();
    if (!dates.includes(fecha)) {
      dates.push(fecha);
      dates.sort();
      try { await AsyncStorage.setItem(KEY_READ_DATES, JSON.stringify(dates)); } catch { /* noop */ }
    }
  }

  /**
   * Racha actual: días consecutivos leídos terminando hoy (o ayer, si hoy
   * aún no se lee, para no romper la racha a primera hora).
   */
  async getStreak(): Promise<number> {
    const dates = new Set(await this.getReadDates());
    const today = await this.effectiveToday();
    let cursor = dates.has(today) ? today : addDaysISO(today, -1);
    let streak = 0;
    while (dates.has(cursor)) {
      streak++;
      cursor = addDaysISO(cursor, -1);
    }
    return streak;
  }
}

export default new DevocionalService();
