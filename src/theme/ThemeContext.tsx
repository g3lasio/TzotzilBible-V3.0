/**
 * ThemeContext — Temas de lectura (Fase 2).
 *
 * Tres temas (claro, oscuro, sepia): papel y tinta con el verde de la
 * casa. El verde neón (#00ff88) es la identidad en los tres: en oscuro
 * va directo sobre el fondo; en claro viaja contrastado por diseño —
 * sobre contenedor oscuro (accentContainer) o como relleno con texto
 * casi negro encima (accentFill) — y el esmeralda oscuro queda como
 * respaldo para texto suelto. En sepia la misma lógica en clave cálida.
 * Texto de lectura en serif con interlineado 1.6 y tamaños S/M/L/XL.
 * La elección se guarda en AsyncStorage y se aplica en toda la app.
 */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeName = 'claro' | 'oscuro' | 'sepia';
export type FontSizeName = 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  /** Acento como texto suelto sobre el fondo del tema (pasa AA en su fondo). */
  accent: string;
  accentSoft: string;
  /**
   * Contenedor oscuro de acento y su contenido: el neón no pasa como texto
   * sobre fondos claros, así que viaja sobre un contenedor oscuro (#0a0e14)
   * con contraste altísimo (14.42:1). En sepia el contenedor es cálido.
   */
  accentContainer: string;
  accentOnContainer: string;
  /**
   * Relleno de acento para botones primarios y su contenido: relleno neón
   * con texto casi negro encima (#052e1b sobre #00ff88 = 11.08:1). En sepia
   * el relleno es el oliva-esmeralda con texto papel (6.09:1).
   */
  accentFill: string;
  accentOnFill: string;
  border: string;
  danger: string;
}

const THEMES: Record<ThemeName, ThemeColors> = {
  claro: {
    background: '#faf6ee',
    surface: '#fffdf8',
    surfaceAlt: '#f1e9d8',
    text: '#2b2118',
    textMuted: '#7a6a55',
    // Verde esmeralda oscuro: 5.76:1 sobre el fondo claro (WCAG AA).
    // Es el RESPALDO para texto suelto; la identidad (neón) va en los
    // contenedores y rellenos de abajo, contrastada por diseño.
    accent: '#00703c',
    accentSoft: '#dcefe0',
    accentContainer: '#0a0e14',
    accentOnContainer: '#00ff88',
    accentFill: '#00ff88',
    accentOnFill: '#052e1b',
    border: '#e2d7c3',
    danger: '#b3261e',
  },
  oscuro: {
    background: '#171310',
    surface: '#221c17',
    surfaceAlt: '#2e2620',
    text: '#f2e9dc',
    textMuted: '#b3a58f',
    // Verde neón de la identidad original de la app (13.77:1 sobre el fondo).
    accent: '#00ff88',
    accentSoft: '#143622',
    accentContainer: '#0a0e14',
    accentOnContainer: '#00ff88',
    accentFill: '#00ff88',
    accentOnFill: '#052e1b',
    border: '#3d342a',
    danger: '#e57373',
    },
  sepia: {
    background: '#f3e7cf',
    surface: '#fbf3df',
    surfaceAlt: '#ecd9b4',
    text: '#3a2c1c',
    textMuted: '#8a7350',
    // Verde oliva-esmeralda oscuro: 5.50:1 sobre el fondo sepia (WCAG AA).
    accent: '#446512',
    accentSoft: '#e3ddb0',
    // Misma lógica de contraste, en clave cálida: contenedor oscuro cálido
    // con texto papel (11.01:1) y relleno oliva con texto papel (6.09:1).
    accentContainer: '#3a2c1c',
    accentOnContainer: '#f3e7cf',
    accentFill: '#446512',
    accentOnFill: '#fbf3df',
    border: '#d9c294',
    danger: '#a52a21',
  },
};

/** Tamaños de letra de lectura: tamaño e interlineado 1.6. */
export const FONT_SIZES: Record<FontSizeName, { fontSize: number; lineHeight: number }> = {
  S: { fontSize: 16, lineHeight: 26 },
  M: { fontSize: 19, lineHeight: 30 },
  L: { fontSize: 22, lineHeight: 35 },
  XL: { fontSize: 26, lineHeight: 42 },
  XXL: { fontSize: 30, lineHeight: 48 },
  XXXL: { fontSize: 34, lineHeight: 54 },
};

export const READING_FONT_FAMILY = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: 'Georgia, "Times New Roman", serif',
});

const THEME_KEY = 'ui_theme_name';
const FONT_KEY = 'ui_font_size_name';

interface ThemeContextValue {
  themeName: ThemeName;
  colors: ThemeColors;
  setThemeName: (t: ThemeName) => void;
  fontSizeName: FontSizeName;
  fontSize: number;
  lineHeight: number;
  setFontSizeName: (s: FontSizeName) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeName: 'oscuro',
  colors: THEMES.oscuro,
  setThemeName: () => {},
  fontSizeName: 'M',
  fontSize: FONT_SIZES.M.fontSize,
  lineHeight: FONT_SIZES.M.lineHeight,
  setFontSizeName: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Oscuro por defecto: papel y tinta también de noche, con el verde neón de la casa.
  const [themeName, setThemeNameState] = useState<ThemeName>('oscuro');
  const [fontSizeName, setFontSizeNameState] = useState<FontSizeName>('M');

  useEffect(() => {
    (async () => {
      const [t, f] = await Promise.all([
        AsyncStorage.getItem(THEME_KEY),
        AsyncStorage.getItem(FONT_KEY),
      ]);
      if (t === 'claro' || t === 'oscuro' || t === 'sepia') setThemeNameState(t);
      if (f === 'S' || f === 'M' || f === 'L' || f === 'XL' || f === 'XXL' || f === 'XXXL') setFontSizeNameState(f);
    })();
  }, []);

  const value = useMemo<ThemeContextValue>(() => ({
    themeName,
    colors: THEMES[themeName],
    setThemeName: (t: ThemeName) => {
      setThemeNameState(t);
      AsyncStorage.setItem(THEME_KEY, t).catch(() => {});
    },
    fontSizeName,
    fontSize: FONT_SIZES[fontSizeName].fontSize,
    lineHeight: FONT_SIZES[fontSizeName].lineHeight,
    setFontSizeName: (s: FontSizeName) => {
      setFontSizeNameState(s);
      AsyncStorage.setItem(FONT_KEY, s).catch(() => {});
    },
  }), [themeName, fontSizeName]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
