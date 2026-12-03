import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, StyleSheet, Share, TouchableOpacity } from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BibleService } from '../services/BibleService';
import { databaseService } from '../services/DatabaseService';
import { userDataService, LastPosition } from '../services/UserDataService';
import { audioService, ChapterAudioState } from '../services/AudioService';
import { parseReference } from '../utils/reference';
import { useTheme, READING_FONT_FAMILY } from '../theme/ThemeContext';
import MainLayout from '../components/MainLayout';
import type { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

/**
 * Inicio (Fase 2): Escuchar hoy · Versículo del día · Continuar leyendo ·
 * Mi progreso. Botones grandes (≥48px) con icono y palabra.
 */
export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { colors, fontSize, lineHeight } = useTheme();
  const [dailyPromise, setDailyPromise] = useState('');
  const [promiseReference, setPromiseReference] = useState('');
  const [loading, setLoading] = useState(true);
  const [lastPosition, setLastPosition] = useState<LastPosition | null>(null);
  const [chaptersRead, setChaptersRead] = useState(0);
  const [bookmarksCount, setBookmarksCount] = useState(0);
  const [audioState, setAudioState] = useState<ChapterAudioState>(audioService.getState());

  useEffect(() => audioService.subscribe(setAudioState), []);

  const loadDailyPromise = useCallback(async () => {
    try {
      const promise = await BibleService.getRandomPromise();
      const parts = promise.split(' - ');
      if (parts.length > 1) {
        setDailyPromise(parts[0]);
        setPromiseReference(parts[1]);
      } else {
        setDailyPromise(promise);
        setPromiseReference('Salmo 23:1');
      }
    } catch (error) {
      console.error('Error loading daily promise:', error);
      setDailyPromise('El Señor es mi pastor; nada me faltará.');
      setPromiseReference('Salmo 23:1');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProgress = useCallback(async () => {
    const [pos, chapters, bookmarks] = await Promise.all([
      userDataService.getLastPosition(),
      userDataService.countChaptersRead(),
      userDataService.listBookmarks(),
    ]);
    setLastPosition(pos);
    setChaptersRead(chapters);
    setBookmarksCount(bookmarks.length);
  }, []);

  useEffect(() => { loadDailyPromise(); }, [loadDailyPromise]);
  useFocusEffect(useCallback(() => { loadProgress(); }, [loadProgress]));

  /** «Escuchar hoy»: lee en voz alta el capítulo del versículo del día (tzotzil). */
  const handleListenToday = async () => {
    if (audioState.status === 'playing') {
      audioService.pause();
      return;
    }
    if (audioState.status === 'paused') {
      audioService.resume();
      return;
    }
    try {
      const books = await BibleService.getBooks();
      const ref = parseReference(promiseReference, books);
      if (ref) {
        const verses = await databaseService.getVerses(ref.book.name, ref.chapter);
        const texts = verses.map((v) => v.text_tzotzil || '');
        if (texts.some((t) => t.trim())) {
          await audioService.playChapter(ref.book.name, ref.chapter, texts, Math.max(0, (ref.verse ?? 1) - 1));
          return;
        }
      }
      // Respaldo: lee solo la promesa del día.
      await audioService.playChapter('Promesa del día', 0, [dailyPromise]);
    } catch (error) {
      console.error('Error en Escuchar hoy:', error);
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${dailyPromise}\n\n${promiseReference}\n\n- Tzotzil Bible`,
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const goToVerse = (book: string, chapter: number, verse?: number) => {
    navigation.navigate('MainTabs', {
      screen: 'BibleTab',
      params: { screen: 'Verses', params: { book, chapter, initialVerse: verse } },
    } as any);
  };

  const openDailyVerse = async () => {
    const books = await BibleService.getBooks();
    const ref = parseReference(promiseReference, books);
    if (ref) goToVerse(ref.book.name, ref.chapter, ref.verse ?? undefined);
  };

  const isListeningThis = audioState.status !== 'idle';

  return (
    <MainLayout>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* ▶ ESCUCHAR HOY — botón gigante */}
        <TouchableOpacity
          style={[styles.listenButton, { backgroundColor: colors.accent }]}
          onPress={handleListenToday}
          activeOpacity={0.85}
          accessibilityLabel="Escuchar hoy"
        >
          <MaterialCommunityIcons
            name={audioState.status === 'playing' ? 'pause' : 'play'}
            size={40}
            color={colors.surface}
          />
          <View style={styles.listenTexts}>
            <Text style={[styles.listenTitle, { color: colors.surface }]}>
              {audioState.status === 'playing' ? 'Pausar' : audioState.status === 'paused' ? 'Seguir escuchando' : 'Escuchar hoy'}
            </Text>
            <Text style={[styles.listenSubtitle, { color: colors.surface }]}>
              {isListeningThis
                ? `${audioState.bookName} ${audioState.chapter} · versículo ${audioState.verseIndex + 1} de ${audioState.totalVerses}`
                : `El capítulo de hoy en tzotzil · ${promiseReference}`}
            </Text>
          </View>
          {isListeningThis && (
            <TouchableOpacity
              onPress={() => audioService.stop()}
              style={styles.stopButton}
              accessibilityLabel="Detener"
            >
              <MaterialCommunityIcons name="stop" size={28} color={colors.surface} />
            </TouchableOpacity>
          )}
        </TouchableOpacity>

        {/* VERSÍCULO DEL DÍA */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="star-four-points" size={20} color={colors.accent} />
            <Text style={[styles.cardTitle, { color: colors.accent }]}>Versículo del día</Text>
          </View>
          {loading ? (
            <ActivityIndicator size="small" color={colors.accent} style={styles.loader} />
          ) : (
            <TouchableOpacity onPress={openDailyVerse} activeOpacity={0.7}>
              <Text style={[styles.promiseText, { color: colors.text, fontFamily: READING_FONT_FAMILY, fontSize, lineHeight }]}>
                {dailyPromise}
              </Text>
              <Text style={[styles.referenceText, { color: colors.accent }]}>{promiseReference}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.shareButton, { borderColor: colors.accent }]}
            onPress={handleShare}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="share-variant" size={18} color={colors.accent} />
            <Text style={[styles.shareButtonText, { color: colors.accent }]}>Compartir</Text>
          </TouchableOpacity>
        </View>

        {/* CONTINUAR LEYENDO */}
        {lastPosition && (
          <TouchableOpacity
            style={[styles.card, styles.rowCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => goToVerse(lastPosition.book_name, lastPosition.chapter, lastPosition.verse)}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="book-open-page-variant" size={30} color={colors.accent} />
            <View style={styles.rowTexts}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>Continuar leyendo</Text>
              <Text style={[styles.rowSubtitle, { color: colors.textMuted }]}>
                {lastPosition.book_name} {lastPosition.chapter}:{lastPosition.verse}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={26} color={colors.textMuted} />
          </TouchableOpacity>
        )}

        {/* MI PROGRESO */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="chart-line" size={20} color={colors.accent} />
            <Text style={[styles.cardTitle, { color: colors.accent }]}>Mi progreso</Text>
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: colors.text }]}>{chaptersRead}</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Capítulos leídos</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <TouchableOpacity
              style={styles.statItem}
              onPress={() => navigation.navigate('MainTabs', { screen: 'BookmarksTab' } as any)}
            >
              <Text style={[styles.statNumber, { color: colors.text }]}>{bookmarksCount}</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Marcadores</Text>
            </TouchableOpacity>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: colors.text }]}>66</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Libros</Text>
            </View>
          </View>
        </View>

        {/* ACCESOS */}
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Accesos rápidos</Text>
        <View style={styles.quickGrid}>
          {[
            { icon: 'book-open-page-variant', label: 'Leer', onPress: () => navigation.navigate('MainTabs', { screen: 'BibleTab' } as any) },
            { icon: 'creation', label: 'Preguntar a Nevin', onPress: () => navigation.navigate('MainTabs', { screen: 'BibleTab', params: { screen: 'Nevin' } } as any) },
            { icon: 'book-clock', label: 'Plan de lectura', onPress: () => navigation.navigate('ReadingPlan') },
            { icon: 'timeline-text', label: 'Cronología', onPress: () => navigation.navigate('Timeline') },
          ].map((action) => (
            <TouchableOpacity
              key={action.label}
              style={[styles.quickCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              activeOpacity={0.8}
              onPress={action.onPress}
            >
              <MaterialCommunityIcons name={action.icon as any} size={28} color={colors.accent} />
              <Text style={[styles.quickLabel, { color: colors.text }]}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </MainLayout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  contentContainer: { padding: 16, paddingBottom: 24 },
  listenButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 20,
    marginTop: 8,
    marginBottom: 16,
    minHeight: 84,
  },
  listenTexts: { flex: 1, marginLeft: 14 },
  listenTitle: { fontSize: 22, fontWeight: '800' },
  listenSubtitle: { fontSize: 13, marginTop: 2, opacity: 0.9 },
  stopButton: { padding: 10 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    marginBottom: 16,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  cardTitle: { fontSize: 14, fontWeight: '800', marginLeft: 8, textTransform: 'uppercase', letterSpacing: 1 },
  loader: { marginVertical: 24 },
  promiseText: { textAlign: 'left' },
  referenceText: { fontWeight: '700', fontSize: 15, marginTop: 12 },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 25,
    borderWidth: 1.5,
    marginTop: 16,
    minHeight: 48,
  },
  shareButtonText: { fontWeight: '600', fontSize: 14, marginLeft: 8 },
  rowCard: { flexDirection: 'row', alignItems: 'center', minHeight: 76 },
  rowTexts: { flex: 1, marginLeft: 14 },
  rowTitle: { fontSize: 17, fontWeight: '700' },
  rowSubtitle: { fontSize: 13, marginTop: 2 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  statItem: { alignItems: 'center', flex: 1 },
  statNumber: { fontSize: 26, fontWeight: '800' },
  statLabel: { fontSize: 11, marginTop: 4, textTransform: 'uppercase', textAlign: 'center' },
  statDivider: { width: 1, height: 40 },
  sectionTitle: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 12, marginLeft: 4 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  quickCard: {
    width: '48%',
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 18,
    paddingHorizontal: 14,
    marginBottom: 12,
    alignItems: 'center',
    minHeight: 96,
    justifyContent: 'center',
  },
  quickLabel: { fontSize: 13, fontWeight: '600', textAlign: 'center', marginTop: 10 },
});
