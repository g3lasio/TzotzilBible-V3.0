import React, { useEffect, useState, useRef, useMemo } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, Share, TouchableOpacity, Dimensions, Modal, Pressable } from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import { useRoute, useNavigation, CommonActions } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { useKeepAwake } from 'expo-keep-awake';
import { BibleService } from '../services/BibleService';
import { VerseService } from '../services/VerseService';
import type { BibleVerse } from '../types/bible';
import type { BibleStackParamList } from '../types/navigation';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import MainLayout from '../components/MainLayout';
import VersionToggle, { TogglePosition } from '../components/VersionToggle';
import VersionPickerModal from '../components/VersionPickerModal';
import VersionPill from '../components/VersionPill';
import BibleWheelPicker from '../components/BibleWheelPicker';
import { TZOTZIL_VERSION, SECONDARY_VERSIONS, BibleVersion, getVersionById } from '../constants/bibleVersions';
import { useTheme, READING_FONT_FAMILY, ThemeColors, FontSizeName } from '../theme/ThemeContext';
import { userDataService } from '../services/UserDataService';
import { audioService, ChapterAudioState } from '../services/AudioService';
import { versionManager } from '../services/VersionManager';

const DEFAULT_SECONDARY_VERSION = 'rv1960';

const getAvailableSecondaryVersion = (versionId: string): BibleVersion => {
  const version = getVersionById(versionId);
  if (version && version.isAvailable && !version.isPrimary) {
    return version;
  }
  const defaultVersion = getVersionById(DEFAULT_SECONDARY_VERSION);
  return defaultVersion!;
};

type VersesRouteProp = RouteProp<BibleStackParamList, 'Verses'>;
type NavigationProp = NativeStackNavigationProp<BibleStackParamList>;

const { width } = Dimensions.get('window');
const isSmallScreen = width < 600;

type ViewMode = 'stacked' | 'parallel';
type DisplayMode = 'tzotzil' | 'both' | 'secondary';

const displayModeToToggle = (mode: DisplayMode): TogglePosition => {
  switch (mode) {
    case 'tzotzil': return 'left';
    case 'both': return 'center';
    case 'secondary': return 'right';
  }
};

const toggleToDisplayMode = (position: TogglePosition): DisplayMode => {
  switch (position) {
    case 'left': return 'tzotzil';
    case 'center': return 'both';
    case 'right': return 'secondary';
  }
};

/** Colores de resaltado: fondo translúcido (legible en claro y oscuro). */
const HIGHLIGHT_COLORS: { name: string; value: string; dot: string }[] = [
  { name: 'Amarillo', value: 'rgba(255, 213, 79, 0.38)', dot: '#ffd54f' },
  { name: 'Verde', value: 'rgba(129, 199, 132, 0.38)', dot: '#81c784' },
  { name: 'Azul', value: 'rgba(100, 181, 246, 0.38)', dot: '#64b5f6' },
  { name: 'Rosa', value: 'rgba(240, 128, 171, 0.38)', dot: '#f080ab' },
];

const FAVORITES_KEY = 'verse_favorites';
const SELECTED_VERSION_KEY = 'selected_secondary_version';
const DISPLAY_MODE_KEY = 'display_mode';
const FONT_SIZE_KEY = 'verse_font_size';
const LINE_SPACING_KEY = 'verse_line_spacing';

/** Pasos de tamaño de lectura: los de siempre + XL/XXL/XXXL (26/30/34 px). */
type FontSizeStep = 'small' | 'medium' | 'large' | 'xlarge' | 'xxlarge' | 'xxxlarge';
const FONT_STEPS: { key: FontSizeStep; themeName: FontSizeName; px: number }[] = [
  { key: 'small', themeName: 'S', px: 16 },
  { key: 'medium', themeName: 'M', px: 19 },
  { key: 'large', themeName: 'L', px: 22 },
  { key: 'xlarge', themeName: 'XL', px: 26 },
  { key: 'xxlarge', themeName: 'XXL', px: 30 },
  { key: 'xxxlarge', themeName: 'XXXL', px: 34 },
];

/** Interlineado de lectura: multiplicador sobre el interlineado del tema. */
type LineSpacing = 'compact' | 'normal' | 'wide';
const LINE_SPACING_MULTIPLIERS: Record<LineSpacing, number> = {
  compact: 0.88,
  normal: 1,
  wide: 1.18,
};

export default function VersesScreen() {
  const route = useRoute<VersesRouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const theme = useTheme();
  const { colors } = theme;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { book, chapter, initialVerse, fromReadingPlan, planDay, totalChapters } = route.params;
  
  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('both');
  const [selectedSecondaryVersion, setSelectedSecondaryVersion] = useState('rv1960');
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const scrollOffsetRef = useRef(0);
  const [menuVisible, setMenuVisible] = useState(false);
  const [selectedVerse, setSelectedVerse] = useState<BibleVerse | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [highlights, setHighlights] = useState<Record<string, string>>({});
  const [fontSize, setFontSize] = useState<FontSizeStep>('medium');
  const [lineSpacing, setLineSpacing] = useState<LineSpacing>('normal');
  const [focusMode, setFocusMode] = useState(false);
  const [chaptersRead, setChaptersRead] = useState(0);
  const [canComplete, setCanComplete] = useState(false);
  const [wheelPickerVisible, setWheelPickerVisible] = useState(false);
  const [audioState, setAudioState] = useState<ChapterAudioState>(audioService.getState());

  // Pantalla despierta mientras se lee un capítulo (se libera al salir).
  useKeepAwake();

  useEffect(() => audioService.subscribe(setAudioState), []);
  // Al salir del capítulo o cambiar de capítulo, el audio se detiene.
  useEffect(() => {
    return () => { audioService.stop(); };
  }, [book, chapter]);

  const loadVerses = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const verseData = await BibleService.getVerses(book, chapter);
      setVerses(verseData);
      setError(null);

      // Historial + «continuar leyendo» (Fase 1)
      if (verseData.length > 0) {
        const first = verseData[0];
        userDataService.recordHistory({
          book_id: first.book_id, book_name: book,
          chapter, verse: initialVerse ?? first.verse,
        }).catch(() => {});
        userDataService.setLastPosition({
          book_id: first.book_id, book_name: book,
          chapter, verse: initialVerse ?? first.verse,
        }).catch(() => {});
      }

      // Track chapter read for reading plan
      if (fromReadingPlan && planDay) {
        const ReadingPlanService = (await import('../services/ReadingPlanService')).default;
        // Ensure plans are loaded before any plan operations
        await ReadingPlanService.loadPlans();
        await ReadingPlanService.markChapterRead(planDay, book, chapter);
      }
    } catch (err) {
      console.error('Error loading verses:', err);
      setError('Error cargando versículos');
    } finally {
      setLoading(false);
    }
  };

  const loadPreferences = async () => {
    try {
      const [savedVersion, savedDisplayMode, savedFontSize, savedLineSpacing] = await Promise.all([
        AsyncStorage.getItem(SELECTED_VERSION_KEY),
        AsyncStorage.getItem(DISPLAY_MODE_KEY),
        AsyncStorage.getItem(FONT_SIZE_KEY),
        AsyncStorage.getItem(LINE_SPACING_KEY),
      ]);
      
      let normalizedVersion = DEFAULT_SECONDARY_VERSION;
      if (savedVersion) {
        const version = getVersionById(savedVersion);
        if (version && version.isAvailable && !version.isPrimary) {
          normalizedVersion = savedVersion;
        } else {
          await AsyncStorage.setItem(SELECTED_VERSION_KEY, DEFAULT_SECONDARY_VERSION);
        }
      }
      setSelectedSecondaryVersion(normalizedVersion);
      
      if (savedDisplayMode !== null && ['tzotzil', 'both', 'secondary'].includes(savedDisplayMode)) {
        setDisplayMode(savedDisplayMode as DisplayMode);
      }
      
      const savedStep = FONT_STEPS.find((s) => s.key === savedFontSize);
      if (savedStep) {
        setFontSize(savedStep.key);
        // El tamaño vive en el tema global (Fase 2): S/M/L/XL/XXL/XXXL.
        theme.setFontSizeName(savedStep.themeName);
      }

      if (savedLineSpacing === 'compact' || savedLineSpacing === 'normal' || savedLineSpacing === 'wide') {
        setLineSpacing(savedLineSpacing);
      }
    } catch (error) {
      console.error('Error loading preferences:', error);
    }
  };

  const savePreferences = async (versionId: string, mode: DisplayMode) => {
    try {
      await Promise.all([
        AsyncStorage.setItem(SELECTED_VERSION_KEY, versionId),
        AsyncStorage.setItem(DISPLAY_MODE_KEY, mode),
      ]);
    } catch (error) {
      console.error('Error saving preferences:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadVerses();
    setRefreshing(false);
  };

  useEffect(() => {
    versionManager.initialize();
    loadVerses();
    loadPreferences();
    loadFavorites();
    VerseService.getAllHighlights().then(setHighlights).catch(() => {});
  }, [book, chapter]);

  const verseKey = (verse: BibleVerse) => `${book}-${chapter}-${verse.verse}`;

  /** Aplica o quita el resaltado de color del versículo (persiste en AsyncStorage). */
  const applyHighlight = async (verse: BibleVerse, color: string | null) => {
    const key = verseKey(verse);
    if (color) {
      await VerseService.handleHighlight(key, color);
    } else {
      await VerseService.removeHighlight(key);
    }
    setHighlights(await VerseService.getAllHighlights());
    setMenuVisible(false);
    setSelectedVerse(null);
  };

  /** Copia el versículo al portapapeles (referencia + texto visible). */
  const copyVerse = async (verse: BibleVerse) => {
    let text = `${book} ${chapter}:${verse.verse}\n${verse.text_tzotzil || ''}`;
    if (displayMode !== 'tzotzil') {
      const result = getVerseText(verse, currentSecondaryVersion);
      if (result.state === 'ok') text += `\n${result.text}`;
    }
    await Clipboard.setStringAsync(text);
    setMenuVisible(false);
    setSelectedVerse(null);
  };

  // Check reading progress for reading plan
  // Runs after verses load (which triggers markChapterRead), so progress is up-to-date
  useEffect(() => {
    if (!fromReadingPlan || !planDay || !totalChapters) return;
    const checkProgress = async () => {
      const ReadingPlanService = (await import('../services/ReadingPlanService')).default;
      // Ensure plans are loaded so getDayReading works correctly
      await ReadingPlanService.loadPlans();
      // Use getReadingProgress which filters only the required chapters for this day
      const progress = await ReadingPlanService.getReadingProgress(planDay);
      const clampedRead = Math.min(progress.read, totalChapters);
      setChaptersRead(clampedRead);
      // canComplete = all required chapters for this day have been read
      setCanComplete(progress.read >= progress.total && progress.total > 0);
    };
    checkProgress();
  }, [fromReadingPlan, planDay, totalChapters, loading]); // re-check after each chapter loads

  const loadFavorites = async () => {
    try {
      const stored = await AsyncStorage.getItem(FAVORITES_KEY);
      if (stored) {
        setFavorites(new Set(JSON.parse(stored)));
      }
    } catch (error) {
      console.error('Error loading favorites:', error);
    }
  };

  const toggleFavorite = async (verse: BibleVerse) => {
    const verseKey = `${book}-${chapter}-${verse.verse}`;
    const newFavorites = new Set(favorites);
    const isFav = newFavorites.has(verseKey);

    if (isFav) {
      newFavorites.delete(verseKey);
    } else {
      newFavorites.add(verseKey);
    }

    setFavorites(newFavorites);
    await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify([...newFavorites]));

    // Espejo en UserDataService: el marcador vive también en la pantalla
    // de Marcadores (Fase 1), con el texto tzotzil como principal.
    try {
      if (isFav) {
        await userDataService.removeBookmark(verse.book_id, chapter, verse.verse, 'tzotzil');
      } else {
        await userDataService.addBookmark({
          book_id: verse.book_id,
          book_name: book,
          chapter,
          verse: verse.verse,
          version_id: 'tzotzil',
          text: verse.text_tzotzil || '',
        });
      }
    } catch (e) {
      console.error('Error espejando marcador:', e);
    }
    setMenuVisible(false);
    setSelectedVerse(null);
  };

  const isFavorite = (verse: BibleVerse) => {
    return favorites.has(`${book}-${chapter}-${verse.verse}`);
  };

  const openVerseMenu = (verse: BibleVerse) => {
    setSelectedVerse(verse);
    setMenuVisible(true);
  };

  const askNevinAboutVerse = (verse: BibleVerse) => {
    setMenuVisible(false);
    setSelectedVerse(null);

    const question = `Nevin, explícame este versículo: ${book} ${chapter}:${verse.verse}`;

    // Nevin vive dentro de este mismo stack («Leer») desde la Fase 2.
    navigation.navigate('Nevin', {
      initialQuestion: question,
      verseContext: {
        book,
        chapter,
        verse: verse.verse,
        textTzotzil: verse.text_tzotzil,
        textSpanish: verse.text,
      },
    });
  };

  /** Escucha un solo versículo en voz alta (acción «Escuchar»). */
  const listenVerse = (verse: BibleVerse) => {
    setMenuVisible(false);
    setSelectedVerse(null);
    const text = displayMode === 'secondary'
      ? (verse[currentSecondaryVersion.textField] || '')
      : (verse.text_tzotzil || '');
    if (text.trim()) {
      audioService.playChapter(book, chapter, [text]);
    }
  };

  /** Lee el capítulo completo en la vista actual (tzotzil por defecto). */
  const listenChapter = () => {
    if (audioState.status === 'playing' && audioState.bookName === book && audioState.chapter === chapter) {
      audioService.pause();
      return;
    }
    if (audioState.status === 'paused' && audioState.bookName === book && audioState.chapter === chapter) {
      audioService.resume();
      return;
    }
    const texts = verses.map((v) => displayMode === 'secondary'
      ? (v[currentSecondaryVersion.textField] || '')
      : (v.text_tzotzil || ''));
    audioService.playChapter(book, chapter, texts);
  };

  const handleDisplayModeChange = (mode: DisplayMode) => {
    setDisplayMode(mode);
    savePreferences(selectedSecondaryVersion, mode);
  };

  const handleVersionSelect = async (versionId: string) => {
    const version = getVersionById(versionId);
    if (version && version.isAvailable) {
      const savedOffset = scrollOffsetRef.current;
      setSelectedSecondaryVersion(versionId);
      // Si el lector estaba en modo solo-tzotzil, la versión elegida no se
      // vería en pantalla: se pasa a «Ambos» para que el cambio sea visible
      // al instante, manteniendo libro y capítulo.
      const effectiveMode = displayMode === 'tzotzil' ? 'both' : displayMode;
      if (effectiveMode !== displayMode) {
        setDisplayMode(effectiveMode);
      }
      savePreferences(versionId, effectiveMode);
      // If this is a downloadable version, reload verses so the
      // enrichment runs with the freshly downloaded data in cache.
      // This fixes the fallback-to-RV1960 bug on web after download.
      // Recarga SILENCIOSA (sin spinner de pantalla completa) para no
      // desmontar el ScrollView y conservar la posición de lectura.
      if (version.isDownloadable) {
        await loadVerses(true);
        setTimeout(() => {
          scrollViewRef.current?.scrollTo({ y: savedOffset, animated: false });
        }, 80);
      }
    }
    setDropdownVisible(false);
  };

  const handleShare = async (verse: BibleVerse, secondaryVersion: BibleVersion) => {
    try {
      let text = `${book} ${chapter}:${verse.verse}\n`;

      if (displayMode === 'tzotzil') {
        text += `\n${TZOTZIL_VERSION.shortName}:\n${verse.text_tzotzil}`;
      } else if (displayMode === 'secondary') {
        const result = getVerseText(verse, secondaryVersion);
        if (result.state === 'ok') {
          text += `\n${secondaryVersion.shortName}:\n${result.text}`;
        } else {
          text += `\n${secondaryVersion.shortName}: (este versículo no aparece en esta versión)`;
        }
      } else {
        text += `\n${TZOTZIL_VERSION.shortName}:\n${verse.text_tzotzil}`;
        const result = getVerseText(verse, secondaryVersion);
        if (result.state === 'ok') {
          text += `\n\n${secondaryVersion.shortName}:\n${result.text}`;
        }
      }

      await Share.share({
        message: `${text}\n\n- Tzotzil Bible`,
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

   const navigateChapter = (direction: 'prev' | 'next') => {
    const newChapter = direction === 'prev' ? chapter - 1 : chapter + 1;
    if (newChapter >= 1) {
      navigation.replace('Verses', {
        book,
        chapter: newChapter,
        // Preserve reading plan context so the floating button and tracking persist
        ...(fromReadingPlan && planDay ? { fromReadingPlan, planDay, totalChapters } : {}),
      });
    }
  };
  const handleWheelPickerSelect = (selectedBook: string, selectedChapter: number) => {
    if (selectedBook === book && selectedChapter === chapter) return;
    navigation.replace('Verses', {
      book: selectedBook,
      chapter: selectedChapter,
      // Preserve reading plan context
      ...(fromReadingPlan && planDay ? { fromReadingPlan, planDay, totalChapters } : {}),
    });
  };

  /**
   * Texto de un versículo en una versión, SIN sustituciones silenciosas
   * (Fase 0): si la versión no trae el versículo, el estado lo dice —
   * 'omitted' (la traducción no lo incluye) o 'not-downloaded' (la
   * versión aún no está en el aparato) — y la pantalla muestra «—»
   * con su nota, nunca el texto de otra versión disfrazado.
   */
  const getVerseText = (
    verse: BibleVerse,
    version: BibleVersion
  ): { text?: string; state: 'ok' | 'omitted' | 'not-downloaded' } => {
    const text = verse[version.textField];
    if (text && text.trim()) {
      return { text, state: 'ok' };
    }
    if (!version.isBundled && !versionManager.isVersionDownloaded(version.id)) {
      return { state: 'not-downloaded' };
    }
    return { state: 'omitted' };
  };

  const currentSecondaryVersion = getAvailableSecondaryVersion(selectedSecondaryVersion);

  // Tamaños de lectura del tema (serif, interlineado 1.6 — Fase 2).
  const getFontSizeValue = () => {
    return { normal: theme.fontSize, parallel: Math.max(13, theme.fontSize - 3) };
  };

  const getLineHeightValue = () => {
    const mult = LINE_SPACING_MULTIPLIERS[lineSpacing];
    return {
      normal: Math.round(theme.lineHeight * mult),
      parallel: Math.round(theme.lineHeight * 0.85 * mult),
    };
  };

  const fontStepIndex = Math.max(0, FONT_STEPS.findIndex((s) => s.key === fontSize));
  const currentFontStep = FONT_STEPS[fontStepIndex];

  /** Sube o baja un paso el tamaño de lectura y lo persiste (tema + llave local). */
  const changeFontSizeBy = async (delta: number) => {
    const next = FONT_STEPS[Math.min(FONT_STEPS.length - 1, Math.max(0, fontStepIndex + delta))];
    if (next.key === fontSize) return;
    setFontSize(next.key);
    theme.setFontSizeName(next.themeName);
    await AsyncStorage.setItem(FONT_SIZE_KEY, next.key);
  };

  const changeLineSpacing = async (spacing: LineSpacing) => {
    setLineSpacing(spacing);
    await AsyncStorage.setItem(LINE_SPACING_KEY, spacing);
  };

  /** Nota visible cuando una versión no trae el versículo (Fase 0). */
  const renderOmittedNote = (state: 'omitted' | 'not-downloaded', small = false) => (
    <View style={styles.omittedBlock}>
      <Text style={[styles.omittedDash, { color: colors.textMuted }, small && styles.omittedDashSmall]}>—</Text>
      <Text style={[styles.omittedText, { color: colors.textMuted }, small && styles.omittedTextSmall]}>
        {state === 'not-downloaded'
          ? `La versión ${currentSecondaryVersion.shortName} aún no está descargada. Ábrela desde el selector de versiones.`
          : `Este versículo no aparece en ${currentSecondaryVersion.shortName}.`}
      </Text>
    </View>
  );

  const renderVerseSingle = (verse: BibleVerse, mode: 'tzotzil' | 'secondary', index = -1) => {
    let verseText: string | undefined;
    let omittedState: 'omitted' | 'not-downloaded' | null = null;

    if (mode === 'tzotzil') {
      verseText = verse.text_tzotzil;
    } else {
      const result = getVerseText(verse, currentSecondaryVersion);
      verseText = result.text;
      if (result.state !== 'ok') omittedState = result.state;
    }

    const isPlayingThis = audioState.status !== 'idle'
      && audioState.bookName === book && audioState.chapter === chapter
      && audioState.verseIndex === index;

    return (
      <TouchableOpacity
        key={verse.id || `${verse.chapter}-${verse.verse}`}
        style={[
          styles.verseCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
          highlights[verseKey(verse)] && { backgroundColor: highlights[verseKey(verse)] },
          initialVerse === verse.verse && { borderColor: colors.accent, borderWidth: 2 },
          isPlayingThis && { borderColor: colors.accent, borderWidth: 2, backgroundColor: colors.accentSoft },
        ]}
        onPress={() => openVerseMenu(verse)}
        onLongPress={() => handleShare(verse, currentSecondaryVersion)}
        activeOpacity={0.8}
      >
        <View style={styles.verseGradient}>
          <View style={styles.singleVerseHeader}>
            <View style={styles.singleHeaderSpacer}>
              {isFavorite(verse) && (
                <MaterialCommunityIcons name="bookmark" size={16} color={colors.accent} />
              )}
            </View>

            <View style={[styles.verseNumberBadge, { backgroundColor: colors.accentSoft }]}>
              <Text style={[styles.verseNumber, { color: colors.accent }]}>{verse.verse}</Text>
            </View>

            <View style={styles.singleHeaderSpacer}>
              <TouchableOpacity
                style={styles.menuButton}
                onPress={() => openVerseMenu(verse)}
              >
                <MaterialCommunityIcons name="dots-vertical" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.textBlock}>
            {omittedState ? (
              renderOmittedNote(omittedState)
            ) : (
              <Text style={[styles.verseText, {
                color: colors.text,
                fontFamily: READING_FONT_FAMILY,
                fontSize: getFontSizeValue().normal,
                lineHeight: getLineHeightValue().normal,
              }]}>{verseText}</Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderVerseParallel = (verse: BibleVerse, index = -1) => {
    const secondaryVersion = currentSecondaryVersion;
    const result = getVerseText(verse, secondaryVersion);
    const isPlayingThis = audioState.status !== 'idle'
      && audioState.bookName === book && audioState.chapter === chapter
      && audioState.verseIndex === index;

    return (
      <TouchableOpacity
        key={verse.id || `${verse.chapter}-${verse.verse}`}
        style={[
          styles.parallelVerseCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
          highlights[verseKey(verse)] && { backgroundColor: highlights[verseKey(verse)] },
          initialVerse === verse.verse && { borderColor: colors.accent, borderWidth: 2 },
          isPlayingThis && { borderColor: colors.accent, borderWidth: 2, backgroundColor: colors.accentSoft },
        ]}
        onPress={() => openVerseMenu(verse)}
        onLongPress={() => handleShare(verse, currentSecondaryVersion)}
        activeOpacity={0.8}
      >
        <View style={styles.parallelVerseGradient}>
          <View style={styles.parallelHeaderRow}>
            <View style={styles.parallelHeaderSpacer}>
              {isFavorite(verse) && (
                <MaterialCommunityIcons name="bookmark" size={16} color={colors.accent} />
              )}
            </View>

            <View style={[styles.parallelVerseNumberBadge, { backgroundColor: colors.accentSoft }]}>
              <Text style={[styles.parallelVerseNumber, { color: colors.accent }]}>{verse.verse}</Text>
            </View>

            <View style={styles.parallelHeaderSpacer}>
              <TouchableOpacity
                style={styles.parallelMenuButton}
                onPress={() => openVerseMenu(verse)}
              >
                <MaterialCommunityIcons name="dots-vertical" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.parallelColumns}>
            <View style={styles.parallelColumnLeft}>
              <Text style={[styles.parallelVerseText, {
                color: colors.text,
                fontFamily: READING_FONT_FAMILY,
                fontSize: getFontSizeValue().parallel,
                lineHeight: getLineHeightValue().parallel,
              }]}>{verse.text_tzotzil}</Text>
            </View>

            <View style={[styles.parallelDivider, { backgroundColor: colors.border }]} />

            <View style={styles.parallelColumnRight}>
              {result.state === 'ok' ? (
                <Text style={[styles.parallelVerseText, {
                  color: colors.text,
                  fontFamily: READING_FONT_FAMILY,
                  fontSize: getFontSizeValue().parallel,
                  lineHeight: getLineHeightValue().parallel,
                }]}>{result.text}</Text>
              ) : (
                renderOmittedNote(result.state, true)
              )}
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading && !refreshing) {
    return (
      <MainLayout title={`${book} ${chapter}`} showBackButton>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Cargando versículos...</Text>
        </View>
      </MainLayout>
    );
  }

  if (error) {
    return (
      <MainLayout title={`${book} ${chapter}`} showBackButton>
        <View style={styles.centered}>
          <MaterialCommunityIcons name="alert-circle" size={60} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      </MainLayout>
    );
  }

  // Custom back handler for reading plan
  const handleBackPress = () => {
    if (fromReadingPlan && planDay) {
      navigation.dispatch(CommonActions.navigate({ name: 'ReadingPlanDay', params: { day: planDay } }));
    } else {
      navigation.goBack();
    }
  };

  return (
    <MainLayout
      title={`${book} ${chapter}`}
      showBackButton
      onBackPress={handleBackPress}
      headerRight={
        <VersionPill
          label={displayMode === 'tzotzil' ? TZOTZIL_VERSION.name : currentSecondaryVersion.shortName}
          onPress={() => setDropdownVisible(true)}
        />
      }
    >
      <View style={styles.container}>
        <View style={styles.controls}>
          <VersionToggle
            value={displayModeToToggle(displayMode)}
            onChange={(position) => handleDisplayModeChange(toggleToDisplayMode(position))}
            onRightDoubleTap={() => setDropdownVisible(true)}
            leftLabel={TZOTZIL_VERSION.shortName}
            centerLabel="Ambos"
            rightLabel={currentSecondaryVersion.shortName}
            leftColor={TZOTZIL_VERSION.color}
            rightColor={currentSecondaryVersion.color}
          />
          {!focusMode && (
            <View style={styles.controlsRow}>
              <TouchableOpacity
                style={styles.goToButton}
                onPress={() => setWheelPickerVisible(true)}
              >
                <MaterialCommunityIcons name="book-open-page-variant" size={13} color={colors.accent} />
                <Text style={styles.goToButtonText}>Ir a libro / capítulo</Text>
                <MaterialCommunityIcons name="chevron-right" size={13} color={colors.accent} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.goToButton}
                onPress={() => setFocusMode(true)}
                accessibilityRole="button"
                accessibilityLabel="Activar modo concentración"
              >
                <MaterialCommunityIcons name="eye-outline" size={13} color={colors.accent} />
                <Text style={styles.goToButtonText}>Concentración</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Escuchar el capítulo (Fase 2): botón grande, reproductor simple */}
          {!focusMode && (
          <View style={styles.listenBar}>
            <TouchableOpacity
              style={[styles.listenChapterButton, { backgroundColor: colors.accentFill }]}
              onPress={listenChapter}
              activeOpacity={0.85}
            >
              <MaterialCommunityIcons
                name={audioState.status === 'playing' && audioState.bookName === book && audioState.chapter === chapter ? 'pause' : 'play'}
                size={26}
                color={colors.accentOnFill}
              />
              <Text style={[styles.listenChapterText, { color: colors.accentOnFill }]}>
                {audioState.status !== 'idle' && audioState.bookName === book && audioState.chapter === chapter
                  ? `Escuchando · ${audioState.verseIndex + 1} de ${audioState.totalVerses}`
                  : 'Escuchar capítulo'}
              </Text>
            </TouchableOpacity>
            {audioState.status !== 'idle' && audioState.bookName === book && audioState.chapter === chapter && (
              <TouchableOpacity
                style={[styles.stopChapterButton, { borderColor: colors.accent }]}
                onPress={() => audioService.stop()}
              >
                <MaterialCommunityIcons name="stop" size={22} color={colors.accent} />
              </TouchableOpacity>
            )}
          </View>
          )}
        </View>

        <ScrollView
          ref={scrollViewRef}
          onScroll={(e) => { scrollOffsetRef.current = e.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={16}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
          }
          showsVerticalScrollIndicator={false}
        >
          {verses.map((verse, index) => {
            if (displayMode === 'both') {
              return renderVerseParallel(verse, index);
            } else if (displayMode === 'tzotzil') {
              return renderVerseSingle(verse, 'tzotzil', index);
            } else {
              return renderVerseSingle(verse, 'secondary', index);
            }
          })}
          
          {!focusMode && (
          <View style={styles.bottomNav}>
            <TouchableOpacity
              style={[styles.bottomNavCard, chapter <= 1 && styles.bottomNavCardDisabled]}
              onPress={() => chapter > 1 && navigateChapter('prev')}
              disabled={chapter <= 1}
            >
              <MaterialCommunityIcons 
                name="chevron-left" 
                size={24} 
                color={chapter <= 1 ? colors.textMuted : colors.accent} 
              />
              <Text style={[styles.bottomNavText, chapter <= 1 && styles.bottomNavTextDisabled]}>
                Anterior
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomNavCardCenter}
              onPress={() => setWheelPickerVisible(true)}
            >
              <MaterialCommunityIcons name="book-open-page-variant" size={20} color={colors.accent} />
              <Text style={styles.bottomNavTextCenter}>Ir a...</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.bottomNavCard}
              onPress={() => navigateChapter('next')}
            >
              <Text style={styles.bottomNavText}>Siguiente</Text>
              <MaterialCommunityIcons name="chevron-right" size={24} color={colors.accent} />
            </TouchableOpacity>
          </View>
          )}
        </ScrollView>

        {focusMode && (
          <TouchableOpacity
            style={styles.focusExitButton}
            onPress={() => setFocusMode(false)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Salir del modo concentración"
          >
            <MaterialCommunityIcons name="eye-off-outline" size={22} color={colors.accent} />
          </TouchableOpacity>
        )}

        {/* Reading Plan: inline progress bar + complete button — sits below ScrollView, above tab bar */}
        {fromReadingPlan && planDay && totalChapters && !focusMode && (
          <View style={styles.readingPlanBar}>
            <View style={styles.readingPlanProgress}>
              <MaterialCommunityIcons
                name={canComplete ? 'check-circle' : 'book-open-page-variant'}
                size={16}
                color={canComplete ? colors.accent : colors.accent}
              />
              <Text style={styles.readingPlanProgressText}>
                {chaptersRead}/{totalChapters} cap.
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.readingPlanButton, !canComplete && styles.readingPlanButtonDisabled]}
              onPress={async () => {
                if (canComplete && planDay) {
                  const ReadingPlanService = (await import('../services/ReadingPlanService')).default;
                  await ReadingPlanService.loadPlans();
                  await ReadingPlanService.markDayCompleted(planDay);
                  navigation.dispatch(CommonActions.navigate({ name: 'ReadingPlanDay', params: { day: planDay } }));
                }
              }}
              disabled={!canComplete}
            >
              <MaterialCommunityIcons name='check-bold' size={16} color={colors.surface} />
              <Text style={styles.readingPlanButtonText}>
                {canComplete ? 'Marcar Completado' : `Faltan ${(totalChapters ?? 0) - chaptersRead} cap.`}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <Modal
          visible={menuVisible}
          transparent
          animationType="fade"
          onRequestClose={() => {
            setMenuVisible(false);
            setSelectedVerse(null);
          }}
        >
          <Pressable 
            style={styles.modalOverlay}
            onPress={() => {
              setMenuVisible(false);
              setSelectedVerse(null);
            }}
          >
            <View style={styles.menuContainer}>
              <LinearGradient
                colors={[colors.surface, colors.surface]}
                style={styles.menuGradient}
              >
                {selectedVerse && (
                  <Text style={styles.menuTitle}>
                    {book} {chapter}:{selectedVerse.verse}
                  </Text>
                )}

                {/* Acciones del versículo (Fase 2): Escuchar · Marcar · Compartir · Comparar */}
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => selectedVerse && listenVerse(selectedVerse)}
                >
                  <MaterialCommunityIcons name="volume-high" size={20} color={colors.accent} />
                  <Text style={styles.menuItemText}>Escuchar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => selectedVerse && toggleFavorite(selectedVerse)}
                >
                  <MaterialCommunityIcons
                    name={selectedVerse && isFavorite(selectedVerse) ? "bookmark" : "bookmark-outline"}
                    size={20}
                    color={colors.danger}
                  />
                  <Text style={styles.menuItemText}>
                    {selectedVerse && isFavorite(selectedVerse) ? 'Quitar marcador' : 'Marcar'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => selectedVerse && handleShare(selectedVerse, currentSecondaryVersion)}
                >
                  <MaterialCommunityIcons name="share-variant" size={20} color={colors.accent} />
                  <Text style={styles.menuItemText}>Compartir</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => selectedVerse && copyVerse(selectedVerse)}
                >
                  <MaterialCommunityIcons name="content-copy" size={20} color={colors.accent} />
                  <Text style={styles.menuItemText}>Copiar</Text>
                </TouchableOpacity>

                <View style={styles.menuItem}>
                  <MaterialCommunityIcons name="marker" size={20} color="#ffd54f" />
                  <Text style={styles.menuItemText}>Resaltar</Text>
                  <View style={styles.fontSizeControl}>
                    {HIGHLIGHT_COLORS.map((c) => (
                      <TouchableOpacity
                        key={c.name}
                        style={[
                          styles.highlightDot,
                          { backgroundColor: c.dot },
                          selectedVerse && highlights[verseKey(selectedVerse)] === c.value && styles.highlightDotActive,
                        ]}
                        onPress={() => selectedVerse && applyHighlight(selectedVerse, c.value)}
                        accessibilityLabel={`Resaltar en ${c.name}`}
                      />
                    ))}
                    {selectedVerse && highlights[verseKey(selectedVerse)] && (
                      <TouchableOpacity
                        style={styles.highlightDot}
                        onPress={() => applyHighlight(selectedVerse, null)}
                        accessibilityLabel="Quitar resaltado"
                      >
                        <MaterialCommunityIcons name="close" size={16} color={colors.text} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => {
                    setMenuVisible(false);
                    setSelectedVerse(null);
                    handleDisplayModeChange('both');
                  }}
                >
                  <MaterialCommunityIcons name="compare-horizontal" size={20} color={colors.accent} />
                  <Text style={styles.menuItemText}>Comparar (tzotzil ↔ español)</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => selectedVerse && askNevinAboutVerse(selectedVerse)}
                >
                  <MaterialCommunityIcons name="creation" size={20} color={colors.accent} />
                  <Text style={styles.menuItemText}>Preguntar a Nevin</Text>
                </TouchableOpacity>

                <View style={styles.menuItem}>
                  <MaterialCommunityIcons name="format-size" size={20} color={colors.accent} />
                  <Text style={styles.menuItemText}>Tamaño de fuente</Text>
                  <View style={styles.fontSizeControl}>
                    <TouchableOpacity
                      style={[styles.fontButton, fontStepIndex === 0 && styles.stepButtonDisabled]}
                      onPress={() => changeFontSizeBy(-1)}
                      disabled={fontStepIndex === 0}
                      accessibilityRole="button"
                      accessibilityLabel="Reducir tamaño de fuente"
                    >
                      <MaterialCommunityIcons name="minus" size={16} color={colors.accent} />
                    </TouchableOpacity>
                    <Text style={styles.fontSizePxLabel}>{currentFontStep.px}</Text>
                    <TouchableOpacity
                      style={[styles.fontButton, fontStepIndex === FONT_STEPS.length - 1 && styles.stepButtonDisabled]}
                      onPress={() => changeFontSizeBy(1)}
                      disabled={fontStepIndex === FONT_STEPS.length - 1}
                      accessibilityRole="button"
                      accessibilityLabel="Aumentar tamaño de fuente"
                    >
                      <MaterialCommunityIcons name="plus" size={16} color={colors.accent} />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.menuItem}>
                  <MaterialCommunityIcons name="format-line-spacing" size={20} color={colors.accent} />
                  <Text style={styles.menuItemText}>Interlineado</Text>
                  <View style={styles.fontSizeControl}>
                    {(
                      [
                        { key: 'compact', label: 'Compacto' },
                        { key: 'normal', label: 'Normal' },
                        { key: 'wide', label: 'Amplio' },
                      ] as { key: LineSpacing; label: string }[]
                    ).map((opt) => (
                      <TouchableOpacity
                        key={opt.key}
                        style={[styles.spacingButton, lineSpacing === opt.key && styles.fontButtonActive]}
                        onPress={() => changeLineSpacing(opt.key)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: lineSpacing === opt.key }}
                      >
                        <Text style={[styles.spacingButtonText, lineSpacing === opt.key && styles.fontButtonTextActive]}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.menuItem, styles.menuItemLast]}
                  onPress={() => {
                    setMenuVisible(false);
                    setSelectedVerse(null);
                  }}
                >
                  <MaterialCommunityIcons name="close" size={20} color={colors.textMuted} />
                  <Text style={[styles.menuItemText, { color: colors.textMuted }]}>Cerrar</Text>
                </TouchableOpacity>
              </LinearGradient>
            </View>
          </Pressable>
        </Modal>

        <VersionPickerModal
          visible={dropdownVisible}
          selectedVersion={selectedSecondaryVersion}
          onSelect={handleVersionSelect}
          onClose={() => setDropdownVisible(false)}
        />

        <BibleWheelPicker
          visible={wheelPickerVisible}
          currentBook={book}
          currentChapter={chapter}
          onSelect={handleWheelPickerSelect}
          onClose={() => setWheelPickerVisible(false)}
        />


      </View>
    </MainLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    color: colors.textMuted,
    fontSize: 16,
  },
  controls: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.accentSoft,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goToButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  goToButtonText: {
    fontSize: 11,
    color: colors.accent,
    fontWeight: '500',
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  navButtons: {
    flexDirection: 'row',
    gap: 4,
  },
  navButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  navButtonDisabled: {
    opacity: 0.35,
  },
  primaryVersionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  versionIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  primaryVersionText: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  toggleContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  toggleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.surfaceAlt,
    gap: 4,
  },
  toggleOptionCenter: {
    marginHorizontal: 6,
  },
  toggleOptionActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentSoft,
  },
  toggleOptionText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  toggleOptionTextActive: {
    color: colors.accent,
  },
  versionDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  versionDropdownText: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '600',
    marginRight: 4,
  },
  versionPlaceholder: {
    width: 70,
  },
  versionSelectButton: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.surfaceAlt,
    marginLeft: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  verseCard: {
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  omittedBlock: {
    alignItems: 'flex-start',
    paddingVertical: 4,
  },
  omittedDash: {
    fontSize: 28,
    fontWeight: '300',
    lineHeight: 32,
  },
  omittedDashSmall: {
    fontSize: 20,
    lineHeight: 24,
  },
  omittedText: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
    fontStyle: 'italic',
  },
  omittedTextSmall: {
    fontSize: 11,
    lineHeight: 15,
  },
  listenBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    width: '100%',
  },
  listenChapterButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 12,
    minHeight: 52,
    gap: 8,
  },
  listenChapterText: {
    fontSize: 16,
    fontWeight: '700',
  },
  stopChapterButton: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  parallelDivider: {
    width: 1,
    alignSelf: 'stretch',
  },
  highlightedVerse: {
    borderColor: colors.accentSoft,
  },
  verseGradient: {
    padding: 16,
  },
  parallelVerseCard: {
    marginBottom: 14,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  parallelVerseGradient: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  parallelHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  parallelHeaderSpacer: {
    flex: 1,
    alignItems: 'center',
  },
  parallelVerseNumberBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.accentFill,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 6,
  },
  parallelVerseNumber: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.accentOnFill,
  },
  parallelMenuButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  parallelColumns: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  parallelColumnLeft: {
    flex: 1,
    paddingRight: 12,
  },
  parallelColumnRight: {
    flex: 1,
    paddingLeft: 12,
  },
  holographicDividerContainer: {
    width: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  holographicDivider: {
    width: 2,
    flex: 1,
    borderRadius: 1,
  },
  holographicGlow: {
    position: 'absolute',
    width: 8,
    top: 0,
    bottom: 0,
    backgroundColor: colors.accentSoft,
    borderRadius: 4,
  },
  parallelVerseText: {
    fontSize: 13,
    lineHeight: 21,
    color: '#e0ecf8',
  },
  verseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  singleVerseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  singleHeaderSpacer: {
    flex: 1,
    alignItems: 'center',
  },
  verseNumberBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accentFill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verseNumber: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.accentOnFill,
  },
  verseHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuContainer: {
    width: '80%',
    maxWidth: 300,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  menuGradient: {
    padding: 16,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.accent,
    marginBottom: 16,
    textAlign: 'center',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.accentSoft,
  },
  menuItemLast: {
    borderBottomWidth: 0,
    marginTop: 8,
  },
  menuItemText: {
    fontSize: 15,
    color: colors.text,
    marginLeft: 12,
  },
  textBlock: {
    marginVertical: 8,
  },
  languageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  languageLabel: {
    fontSize: 11,
    fontWeight: 'bold',
    marginLeft: 6,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  verseText: {
    fontSize: 16,
    lineHeight: 26,
    color: colors.text,
  },
  divider: {
    height: 1,
    backgroundColor: colors.accentSoft,
    marginVertical: 12,
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    gap: 12,
  },
  bottomNavCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  bottomNavCardDisabled: {
    opacity: 0.5,
  },
  bottomNavText: {
    fontSize: 13,
    color: colors.accent,
    fontWeight: '500',
  },
  bottomNavTextDisabled: {
    color: colors.textMuted,
  },
  bottomNavCardCenter: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  bottomNavTextCenter: {
    fontSize: 10,
    color: colors.accent,
    fontWeight: '600',
    marginTop: 2,
  },
  errorText: {
    color: colors.danger,
    textAlign: 'center',
    marginTop: 16,
    fontSize: 16,
  },
  dropdownContainer: {
    width: '85%',
    maxWidth: 340,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  dropdownGradient: {
    padding: 16,
  },
  dropdownTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.accent,
    marginBottom: 16,
    textAlign: 'center',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.accentSoft,
    borderRadius: 8,
  },
  dropdownItemSelected: {
    backgroundColor: colors.accentSoft,
  },
  dropdownItemDisabled: {
    opacity: 0.6,
  },
  dropdownItemLast: {
    borderBottomWidth: 0,
    marginTop: 8,
    justifyContent: 'flex-start',
  },
  dropdownItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dropdownItemText: {
    fontSize: 14,
    color: colors.text,
    fontWeight: '600',
  },
  dropdownItemSubtext: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  dropdownItemTextDisabled: {
    color: colors.textMuted,
  },
  comingSoonBadge: {
    backgroundColor: 'rgba(155, 89, 182, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(155, 89, 182, 0.4)',
  },
  comingSoonText: {
    fontSize: 10,
    color: '#9b59b6',
    fontWeight: '600',
  },
  fontSizeControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 'auto',
  },
  highlightDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  highlightDotActive: {
    borderColor: colors.surface,
    borderWidth: 2,
  },
  fontButton: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  fontButtonActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  fontButtonTextActive: {
    color: colors.accent,
  },
  fontSizePxLabel: {
    minWidth: 28,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  stepButtonDisabled: {
    opacity: 0.35,
  },
  spacingButton: {
    paddingHorizontal: 9,
    height: 32,
    borderRadius: 6,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  spacingButtonText: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600',
  },
  focusExitButton: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  fallbackIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 165, 0, 0.2)',
    gap: 6,
  },
  fallbackText: {
    fontSize: 11,
    color: colors.accent,
    fontStyle: 'italic',
  },
  fallbackIndicatorSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  fallbackTextSmall: {
    fontSize: 9,
    color: colors.accent,
    fontStyle: 'italic',
  },
  floatingButtonContainer: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    alignItems: 'flex-end',
    gap: 10,
  },
  progressBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.accentSoft,
    gap: 6,
  },
  progressText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  floatingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accentFill,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    gap: 8,
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  floatingButtonDisabled: {
    backgroundColor: colors.textMuted,
    opacity: 0.5,
  },
  floatingButtonText: {
    color: colors.accentOnFill,
    fontSize: 14,
    fontWeight: 'bold',
  },
  // Reading plan inline bar styles
  readingPlanBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.accentSoft,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  readingPlanProgress: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    flex: 1,
  },
  readingPlanProgressText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  readingPlanButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: colors.accentFill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  readingPlanButtonDisabled: {
    backgroundColor: colors.surfaceAlt,
    opacity: 0.8,
  },
  readingPlanButtonText: {
    color: colors.accentOnFill,
    fontSize: 13,
    fontWeight: 'bold' as const,
  },
});
