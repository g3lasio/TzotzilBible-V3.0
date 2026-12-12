import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import { useRoute, useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BibleService } from '../services/BibleService';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import type { BibleStackParamList } from '../types/navigation';
import MainLayout from '../components/MainLayout';
import VersionPill from '../components/VersionPill';
import VersionPickerModal from '../components/VersionPickerModal';
import { useActiveSecondaryVersion } from '../hooks/useActiveSecondaryVersion';
import { useTheme, ThemeColors } from '../theme/ThemeContext';

type ChapterRouteProp = RouteProp<BibleStackParamList, 'Chapter'>;
type NavigationProp = NativeStackNavigationProp<BibleStackParamList>;

export default function ChapterScreen() {
  const route = useRoute<ChapterRouteProp>();
  const navigation = useNavigation<NavigationProp>();
  const { book } = route.params;
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const PADDING = 32;
  const GAP = 12;
  const COLUMNS = width < 400 ? 4 : 5;
  const CARD_SIZE = (width - PADDING - (GAP * (COLUMNS - 1))) / COLUMNS;

  const [chapters, setChapters] = useState<number[]>([]);
  // Selector de versión visible en el encabezado (misma llave compartida).
  const { versionId: activeVersionId, version: activeVersion, selectVersion } = useActiveSecondaryVersion();
  const [versionPickerVisible, setVersionPickerVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadChapters = async () => {
    try {
      setLoading(true);
      const chapterData = await BibleService.getChapters(book);
      setChapters(chapterData);
      setError(null);
    } catch (err) {
      console.error('Error loading chapters:', err);
      setError('Error cargando capítulos');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadChapters();
    setRefreshing(false);
  };

  useEffect(() => {
    loadChapters();
  }, [book]);

  const handleChapterPress = (chapterNum: number) => {
    navigation.navigate('Verses', { book, chapter: chapterNum });
  };

  if (loading && !refreshing) {
    return (
      <MainLayout title={book} showBackButton>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Cargando capítulos...</Text>
        </View>
      </MainLayout>
    );
  }

  if (error) {
    return (
      <MainLayout title={book} showBackButton>
        <View style={styles.centered}>
          <MaterialCommunityIcons name="alert-circle" size={60} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      </MainLayout>
    );
  }

  return (
    <MainLayout
      title={book}
      showBackButton
      headerRight={
        <VersionPill label={activeVersion.shortName} onPress={() => setVersionPickerVisible(true)} />
      }
    >
      <View style={styles.container}>
        <View style={styles.headerSection}>
          <MaterialCommunityIcons name="book-open-variant" size={28} color={colors.accent} />
          <Text style={styles.bookTitle}>{book}</Text>
          <Text style={styles.chapterCount}>{chapters.length} capítulos</Text>
        </View>

        <View style={styles.infoCard}>
          <MaterialCommunityIcons name="information" size={20} color={colors.accent} />
          <Text style={styles.infoText}>
            Selecciona un capítulo para comenzar a leer
          </Text>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
          }
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.chaptersGrid}>
            {chapters.map((chapter) => (
              <TouchableOpacity
                key={chapter}
                style={[styles.chapterCard, { width: CARD_SIZE, height: CARD_SIZE }]}
                onPress={() => handleChapterPress(chapter)}
                activeOpacity={0.7}
              >
                <Text style={styles.chapterNumber}>{chapter}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        <VersionPickerModal
          visible={versionPickerVisible}
          selectedVersion={activeVersionId}
          onSelect={selectVersion}
          onClose={() => setVersionPickerVisible(false)}
        />
      </View>
    </MainLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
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
  headerSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  bookTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: colors.text,
    marginTop: 12,
  },
  chapterCount: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 4,
  },
  infoCard: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.accentSoft,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  infoText: {
    marginLeft: 12,
    color: colors.accent,
    fontSize: 14,
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  chaptersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: 12,
  },
  chapterCard: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chapterNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.accent,
  },
  errorText: {
    color: colors.danger,
    textAlign: 'center',
    marginTop: 16,
    fontSize: 16,
  },
});
