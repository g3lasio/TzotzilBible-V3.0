
import AsyncStorage from '@react-native-async-storage/async-storage';

const HIGHLIGHTS_KEY = 'verse_highlights';

export class VerseService {
  static async handleHighlight(verseId: string, color: string) {
    try {
      const highlightData = await VerseService.getAllHighlights();
      highlightData[verseId] = color;
      await AsyncStorage.setItem(HIGHLIGHTS_KEY, JSON.stringify(highlightData));
      return true;
    } catch (error) {
      console.error('Error highlighting verse:', error);
      return false;
    }
  }

  /** Todos los resaltados guardados: { «Libro-capítulo-versículo»: color }. */
  static async getAllHighlights(): Promise<Record<string, string>> {
    try {
      const raw = await AsyncStorage.getItem(HIGHLIGHTS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (error) {
      console.error('Error reading highlights:', error);
      return {};
    }
  }

  static async removeHighlight(verseId: string) {
    try {
      const highlightData = await VerseService.getAllHighlights();
      delete highlightData[verseId];
      await AsyncStorage.setItem(HIGHLIGHTS_KEY, JSON.stringify(highlightData));
      return true;
    } catch (error) {
      console.error('Error removing highlight:', error);
      return false;
    }
  }

  static async shareVerse(verseId: string, verseText: string, reference: string) {
    try {
      const shareText = `${reference}\n\n${verseText}\n\nCompartido desde Biblia Tzotzil`;
      return shareText;
    } catch (error) {
      console.error('Error sharing verse:', error);
      throw error;
    }
  }
}
