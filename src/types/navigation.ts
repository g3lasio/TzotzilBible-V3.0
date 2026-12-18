import { NavigatorScreenParams } from '@react-navigation/native';

export type NevinParams = {
  initialQuestion?: string;
  verseContext?: {
    book: string;
    chapter: number;
    verse: number;
    textTzotzil?: string;
    textSpanish?: string;
  };
  momentId?: string;
} | undefined;

export type BibleStackParamList = {
  BibleList: undefined;
  Chapter: { book: string };
  Verses: {
    book: string;
    chapter: number;
    initialVerse?: number;
    fromReadingPlan?: boolean;
    planDay?: number;
    totalChapters?: number;
  };
  VerseCommentary: {
    book: string;
    chapter: number;
    verse: number;
    textTzotzil?: string;
    textSpanish?: string;
  };
  // Nevin tiene pestaña propia (NevinTab); esta ruta dentro de «Leer» se
  // conserva para el acceso contextual desde el menú de versículo.
  Nevin: NevinParams;
  // Bloque E: lector del módulo deuterocanónico (paquete por versión).
  Deutero: {
    versionId: string;
    versionName: string;
    bookId: number;
    bookName: string;
    chapters: number;
  };
};

export type TabParamList = {
  HomeTab: undefined;
  BibleTab: NavigatorScreenParams<BibleStackParamList>;
  NevinTab: undefined;
  SearchTab: undefined;
  SettingsTab: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<TabParamList>;
  /** MAYORDOMO: el devocional del empresario (fecha opcional YYYY-MM-DD). */
  Mayordomo: { fecha?: string } | undefined;
  Bookmarks: undefined;
  Moments: undefined;
  About: undefined;
  ContactSupport: undefined;
  Legal: { doc: 'privacy' | 'terms' | 'legal' };
  Timeline: undefined;
  TimelineEventDetail: { eventId: string };
  Prophecy2300: undefined;
  Prophecy1260: undefined;
  ReadingPlan: undefined;
  ReadingPlanDay: { day: number };
  ReadingPlanSettings: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
