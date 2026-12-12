import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, StyleSheet, Share, TouchableOpacity } from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BibleService } from '../services/BibleService';
import DevocionalService, { DevocionalCard } from '../services/DevocionalService';
import { MayordomoCardCompact } from '../components/MayordomoCard';
import { databaseService } from '../services/DatabaseService';
import { userDataService, LastPosition } from '../services/UserDataService';
import { audioService, ChapterAudioState } from '../services/AudioService';
import { parseReference } from '../utils/reference';
import { useTheme, READING_FONT_FAMILY } from '../theme/ThemeContext';
import MainLayout from '../components/MainLayout';
import type { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface PlanSummary {
  currentDay: number;
  completedDays: number;
  progressPercentage: number;
  currentStreak: number;
}

/**
 * Inicio — Propuesta B «Sigue donde ibas»:
 * 1) Continuar leyendo (protagonista) · 2) Año Bíblico (día, % y racha) ·
 * 3) Versículo del día compacto · 4) Escuchar hoy · 5) Mi progreso y accesos.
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
  const [plan, setPlan] = useState<PlanSummary | null>(null);
  const [mayordomo, setMayordomo] = useState<DevocionalCard | null>(null);
  const [audioState, setAudioState] = useState<ChapterAudioState>(audioService.getState());

  useEffect(() => audioService.subscribe(setAudioState), []);

  // MAYORDOMO: la tarjeta del día (backend o caché del mes). Si no hay
  // tarjeta disponible, el Inicio cae al versículo del día de siempre.
  useEffect(() => {
    let alive = true;
    DevocionalService.fetchHoy()
      .then((card) => { if (alive) setMayordomo(card); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const loadDailyPromise = useCallback(async () => {
    try {
      const daily = await BibleService.getDailyPromise();
      setDailyPromise(daily.text);
      setPromiseReference(daily.reference || 'Salmo 23:1');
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

    try {
      const ReadingPlanService = (await import('../services/ReadingPlanService')).default;
      await ReadingPlanService.loadPlans();
      const stats = await ReadingPlanService.getStats();
      if (stats && stats.completedDays >= 0 && (await ReadingPlanService.hasActivePlan())) {
        setPlan({
          currentDay: stats.currentDay,
          completedDays: stats.completedDays,
          progressPercentage: stats.progressPercentage,
          currentStreak: stats.currentStreak,
        });
      } else {
        setPlan(null);
      }
    } catch (e) {
      setPlan(null);
    }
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
        {/* 1 · CONTINUAR LEYENDO — tarjeta protagonista */}
        <TouchableOpacity
          style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.accent }]}
          onPress={() => lastPosition
            ? goToVerse(lastPosition.book_name, lastPosition.chapter, lastPosition.verse)
            : navigation.navigate('MainTabs', { screen: 'BibleTab' } as any)}
          activeOpacity={0.85}
        >
          <View style={[styles.heroIcon, { backgroundColor: colors.accentFill }]}>
            <MaterialCommunityIcons name="book-open-page-variant" size={34} color={colors.accentOnFill} />
          </View>
          <View style={styles.rowTexts}>
            <Text style={[styles.heroTitle, { color: colors.text }]}>
              {lastPosition ? 'Continuar leyendo' : 'Empezar a leer'}
            </Text>
            <Text style={[styles.heroSubtitle, { color: colors.textMuted }]}>
              {lastPosition
                ? `${lastPosition.book_name} ${lastPosition.chapter}:${lastPosition.verse}`
                : 'Abre la Biblia donde quieras comenzar'}
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={28} color={colors.system} />
        </TouchableOpacity>

        {/* 2 · AÑO BÍBLICO — día, % y racha (tocable → plan) */}
        <TouchableOpacity
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => navigation.navigate('ReadingPlan')}
          activeOpacity={0.85}
        >
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="book-clock" size={20} color={colors.system} />
            <Text style={[styles.cardTitle, { color: colors.system }]}>Año Bíblico</Text>
            {plan && plan.currentStreak > 0 && (
              <View style={[styles.streakBadge, { backgroundColor: colors.accentSoft }]}>
                <MaterialCommunityIcons name="fire" size={14} color={colors.accent} />
                <Text style={[styles.streakText, { color: colors.accent }]}>{plan.currentStreak} días</Text>
              </View>
            )}
          </View>
          {plan ? (
            <>
              <Text style={[styles.planLine, { color: colors.text }]}>
                Día {plan.currentDay} de 365 · {plan.progressPercentage}% completado
              </Text>
              <View style={[styles.progressTrack, { backgroundColor: colors.accentSoft }]}>
                <View
                  style={[
                    styles.progressFill,
                    { backgroundColor: colors.accent, width: `${Math.min(100, Math.max(0, plan.progressPercentage))}%` },
                  ]}
                />
              </View>
              <Text style={[styles.planHint, { color: colors.textMuted }]}>
                {plan.completedDays} días terminados · Toca para ver la lectura de hoy
              </Text>
            </>
          ) : (
            <Text style={[styles.planLine, { color: colors.text }]}>
              Lee toda la Biblia en un año, un día a la vez. Toca para empezar tu plan.
            </Text>
          )}
        </TouchableOpacity>

        {/* 3 · MAYORDOMO — la tarjeta del día ocupa el lugar del versículo
            diario (lo desplaza). Sin tarjeta (sin red ni caché), se muestra
            el versículo del día de siempre para que el Inicio nunca se rompa. */}
        {mayordomo ? (
          <View style={styles.mayordomoWrap}>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => navigation.navigate('Mayordomo', { fecha: mayordomo.fecha })}
              accessibilityLabel="Abrir el devocional de hoy"
            >
              <MayordomoCardCompact card={mayordomo} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.mayordomoButton}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Mayordomo', { fecha: mayordomo.fecha })}
            >
              <Text style={styles.mayordomoButtonText}>Abrir el devocional de hoy</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={[styles.card, styles.compactCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.compactHeader}>
              <MaterialCommunityIcons name="star-four-points" size={18} color={colors.system} />
              <Text style={[styles.compactTitle, { color: colors.system }]}>Versículo del día</Text>
              <TouchableOpacity
                onPress={handleShare}
                style={styles.shareIconButton}
                accessibilityLabel="Compartir versículo del día"
              >
                <MaterialCommunityIcons name="share-variant" size={20} color={colors.system} />
              </TouchableOpacity>
            </View>
            {loading ? (
              <ActivityIndicator size="small" color={colors.system} style={styles.loader} />
            ) : (
              <TouchableOpacity onPress={openDailyVerse} activeOpacity={0.7}>
                <Text style={[styles.promiseText, { color: colors.text, fontFamily: READING_FONT_FAMILY, fontSize, lineHeight }]}>
                  {dailyPromise}
                </Text>
                <Text style={[styles.referenceText, { color: colors.system }]}>{promiseReference}</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* 4 · ESCUCHAR HOY */}
        <TouchableOpacity
          style={[styles.listenButton, { backgroundColor: colors.accentFill }]}
          onPress={handleListenToday}
          activeOpacity={0.85}
          accessibilityLabel="Escuchar hoy"
        >
          <MaterialCommunityIcons
            name={audioState.status === 'playing' ? 'pause' : 'play'}
            size={40}
            color={colors.accentOnFill}
          />
          <View style={styles.listenTexts}>
            <Text style={[styles.listenTitle, { color: colors.accentOnFill }]}>
              {audioState.status === 'playing' ? 'Pausar' : audioState.status === 'paused' ? 'Seguir escuchando' : 'Escuchar hoy'}
            </Text>
            <Text style={[styles.listenSubtitle, { color: colors.accentOnFill }]}>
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
              <MaterialCommunityIcons name="stop" size={28} color={colors.accentOnFill} />
            </TouchableOpacity>
          )}
        </TouchableOpacity>

        {/* 5 · MI PROGRESO */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="chart-line" size={20} color={colors.system} />
            <Text style={[styles.cardTitle, { color: colors.system }]}>Mi progreso</Text>
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: colors.text }]}>{chaptersRead}</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Capítulos leídos</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <TouchableOpacity
              style={styles.statItem}
              onPress={() => navigation.navigate('Bookmarks')}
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
              <MaterialCommunityIcons name={action.icon as any} size={28} color={colors.system} />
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
  // En tablet el contenido vive en una columna centrada con ancho máximo:
  // nada se estira de borde a borde.
  contentContainer: {
    padding: 16, paddingBottom: 24,
    width: '100%', maxWidth: 680, alignSelf: 'center',
  },
  mayordomoWrap: { marginBottom: 16 },
  mayordomoButton: {
    marginTop: 12,
    backgroundColor: '#d4af37',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  mayordomoButtonText: { color: '#151310', fontWeight: '700', fontSize: 15 },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 2,
    padding: 20,
    marginTop: 8,
    marginBottom: 16,
    minHeight: 92,
  },
  heroIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 20, fontWeight: '800' },
  heroSubtitle: { fontSize: 14, marginTop: 3 },
  rowTexts: { flex: 1, marginLeft: 14 },
  listenButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 20,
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
  compactCard: { padding: 16 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  cardTitle: { fontSize: 14, fontWeight: '800', marginLeft: 8, textTransform: 'uppercase', letterSpacing: 1 },
  compactHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  compactTitle: { fontSize: 13, fontWeight: '800', marginLeft: 8, textTransform: 'uppercase', letterSpacing: 1, flex: 1 },
  shareIconButton: { padding: 6 },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  streakText: { fontSize: 12, fontWeight: '700' },
  planLine: { fontSize: 16, fontWeight: '600' },
  progressTrack: {
    height: 10,
    borderRadius: 5,
    marginTop: 12,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 5 },
  planHint: { fontSize: 12, marginTop: 8 },
  loader: { marginVertical: 24 },
  promiseText: { textAlign: 'left' },
  referenceText: { fontWeight: '700', fontSize: 15, marginTop: 12 },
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
