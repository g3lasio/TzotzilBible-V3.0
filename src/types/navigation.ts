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
  // Fase 2: Nevin vive DENTRO de «Leer», ya no es una pestaña propia.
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
  SearchTab: undefined;
  BibleTab: NavigatorScreenParams<BibleStackParamList>;
  BookmarksTab: undefined;
  SettingsTab: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<TabParamList>;
  Moments: undefined;
  About: undefined;
  ContactSupport: undefined;
  Timeline: undefined;
  TimelineEventDetail: { eventId: string };
  ReadingPlan: undefined;
  ReadingPlanDay: { day: number };
  ReadingPlanSettings: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
