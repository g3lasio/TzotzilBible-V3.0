import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, StyleSheet, SectionList, Dimensions, TouchableOpacity } from 'react-native';
import { Text, Searchbar, ActivityIndicator, Chip, Button } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BibleService } from '../services/BibleService';
import { deuteroService, type DeuteroBook } from '../services/DeuteroService';
import { getVersionById } from '../constants/bibleVersions';
import type { BibleStackParamList } from '../types/navigation';
import MainLayout from '../components/MainLayout';
import VersionPill from '../components/VersionPill';
import VersionPickerModal from '../components/VersionPickerModal';
import { useActiveSecondaryVersion } from '../hooks/useActiveSecondaryVersion';
import { useTheme, ThemeColors } from '../theme/ThemeContext';

interface BookDisplay {
  id: number;
  name: string;
  chapters: number;
  testament: string;
  deutero?: boolean;
}

type NavigationProp = NativeStackNavigationProp<BibleStackParamList>;

const { width } = Dimensions.get('window');

export default function BibleScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [books, setBooks] = useState<BookDisplay[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedTestament, setSelectedTestament] = useState<'all' | 'old' | 'new'>('all');
  // Bloque E: módulo deuterocanónico de la versión secundaria activa.
  const [deuteroVersionId, setDeuteroVersionId] = useState<string | null>(null);
  const [deuteroVersionName, setDeuteroVersionName] = useState('');
  const [deuteroBooks, setDeuteroBooks] = useState<DeuteroBook[]>([]);
  const [deuteroDownloaded, setDeuteroDownloaded] = useState(false);
  const [deuteroBusy, setDeuteroBusy] = useState(false);
  // Selector de versión visible en el encabezado (misma llave compartida).
  const { versionId: activeVersionId, version: activeVersion, selectVersion } = useActiveSecondaryVersion();
  const [versionPickerVisible, setVersionPickerVisible] = useState(false);
  const [deuteroProgress, setDeuteroProgress] = useState(0);
  const [deuteroError, setDeuteroError] = useState('');

  useEffect(() => {
    loadBooks();
  }, []);

  const loadDeutero = useCallback(async () => {
    try {
      const vid = (await AsyncStorage.getItem('selected_secondary_version')) || 'rv1960';
      const version = getVersionById(vid);
      if (!version?.hasDeuterocanon) {
        setDeuteroVersionId(null);
        setDeuteroBooks([]);
        return;
      }
      await deuteroService.initialize();
      setDeuteroVersionId(vid);
      setDeuteroVersionName(version.name);
      const downloaded = deuteroService.isDownloaded(vid);
      setDeuteroDownloaded(downloaded);
      setDeuteroBooks(downloaded ? await deuteroService.getBooks(vid) : []);
    } catch (error) {
      console.error('Error loading deuterocanon:', error);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadDeutero(); }, [loadDeutero]));

  const handleDownloadDeutero = async () => {
    if (!deuteroVersionId) return;
    setDeuteroBusy(true);
    setDeuteroError('');
    const ok = await deuteroService.download(deuteroVersionId, (p, err) => {
      setDeuteroProgress(p);
      if (err) setDeuteroError(err);
    });
    setDeuteroBusy(false);
    if (ok) {
      setDeuteroDownloaded(true);
      setDeuteroBooks(await deuteroService.getBooks(deuteroVersionId));
    }
  };

  const loadBooks = async () => {
    try {
      const data = await BibleService.getBooks();
      const displayBooks: BookDisplay[] = data.map((book: any, index: number) => ({
        id: book.id || book.book_number || index + 1,
        name: book.name || '',
        chapters: book.chapters || book.chapters_count || 0,
        testament: index < 39 ? 'old' : 'new'
      }));
      setBooks(displayBooks);
    } catch (error) {
      console.error('Error loading books:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredBooks = books.filter(book => {
    const matchesSearch = book && book.name ? book.name.toLowerCase().includes(searchQuery.toLowerCase()) : false;
    const matchesTestament = selectedTestament === 'all' || 
      (selectedTestament === 'old' && book.testament === 'old') ||
      (selectedTestament === 'new' && book.testament === 'new');
    return matchesSearch && matchesTestament;
  });

  const oldTestamentBooks = books.filter(b => b.testament === 'old');
  const newTestamentBooks = books.filter(b => b.testament === 'new');

  const renderSectionHeader = ({ section }: { section: { title: string } }) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{section.title}</Text>
      <View style={styles.sectionLine} />
    </View>
  );

  const renderBookCard = (item: BookDisplay) => (
    <TouchableOpacity
      key={item.id}
      style={styles.bookCard}
      onPress={() => {
        if (item.deutero && deuteroVersionId) {
          navigation.navigate('Deutero', {
            versionId: deuteroVersionId,
            versionName: deuteroVersionName,
            bookId: item.id,
            bookName: item.name,
            chapters: item.chapters,
          });
        } else {
          navigation.navigate('Chapter', { book: item.name });
        }
      }}
      activeOpacity={0.7}
    >
      <View style={styles.bookCardGradient}>
        <Text style={styles.bookName}>{item.name}</Text>
        <Text style={styles.bookChapters}>{item.chapters} cap.</Text>
      </View>
    </TouchableOpacity>
  );

  const chunkArray = (arr: BookDisplay[], size: number): BookDisplay[][] => {
    const chunks: BookDisplay[][] = [];
    for (let i = 0; i < arr.length; i += size) {
      chunks.push(arr.slice(i, i + size));
    }
    return chunks;
  };

  const renderRow = ({ item }: { item: BookDisplay[] }) => (
    <View style={styles.rowContainer}>
      {item.map(book => renderBookCard(book))}
      {item.length === 1 && <View style={styles.bookCardPlaceholder} />}
    </View>
  );

  if (loading) {
    return (
      <MainLayout title="Leer">
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.loadingText}>Cargando libros...</Text>
        </View>
      </MainLayout>
    );
  }

  const getSections = () => {
    const filteredOld = oldTestamentBooks.filter(b => 
      b && b.name ? b.name.toLowerCase().includes(searchQuery.toLowerCase()) : false);
    const filteredNew = newTestamentBooks.filter(b => 
      b && b.name ? b.name.toLowerCase().includes(searchQuery.toLowerCase()) : false);

    if (selectedTestament === 'old') {
      return [{ title: 'ANTIGUO TESTAMENTO', data: chunkArray(filteredOld, 2) }];
    }
    if (selectedTestament === 'new') {
      return [{ title: 'NUEVO TESTAMENTO', data: chunkArray(filteredNew, 2) }];
    }
    
    const sections = [];
    if (filteredOld.length > 0) {
      sections.push({ title: 'ANTIGUO TESTAMENTO', data: chunkArray(filteredOld, 2) });
    }
    if (filteredNew.length > 0) {
      sections.push({ title: 'NUEVO TESTAMENTO', data: chunkArray(filteredNew, 2) });
    }
    // Sección propia del módulo deuterocanónico (fuera del canon de 66):
    // solo si la versión activa los trae y su paquete está descargado.
    if (deuteroDownloaded && deuteroBooks.length > 0) {
      const filteredDeutero: BookDisplay[] = deuteroBooks
        .filter(b => b.name.toLowerCase().includes(searchQuery.toLowerCase()))
        .map(b => ({
          id: b.id, name: b.name, chapters: b.chapters_count,
          testament: 'deutero', deutero: true,
        }));
      if (filteredDeutero.length > 0) {
        sections.push({ title: 'DEUTEROCANÓNICOS', data: chunkArray(filteredDeutero, 2) });
      }
    }
    return sections;
  };

  return (
    <MainLayout
      title="Leer"
      headerRight={
        <VersionPill label={activeVersion.shortName} onPress={() => setVersionPickerVisible(true)} />
      }
    >
      <View style={styles.container}>
        <View style={styles.headerSection}>
          <Text style={styles.pageTitle}>Selecciona un Libro</Text>
          <Text style={styles.pageSubtitle}>{books.length} libros disponibles</Text>
        </View>

        <View style={styles.searchContainer}>
          <Searchbar
            placeholder="Buscar libro..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchBar}
            inputStyle={styles.searchInput}
            iconColor={colors.accent}
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.filterContainer}>
          <Chip
            selected={selectedTestament === 'all'}
            onPress={() => setSelectedTestament('all')}
            style={[styles.filterChip, selectedTestament === 'all' && styles.filterChipActive]}
            textStyle={[styles.filterChipText, selectedTestament === 'all' && styles.filterChipTextActive]}
          >
            Todos ({books.length})
          </Chip>
          <Chip
            selected={selectedTestament === 'old'}
            onPress={() => setSelectedTestament('old')}
            style={[styles.filterChip, selectedTestament === 'old' && styles.filterChipActive]}
            textStyle={[styles.filterChipText, selectedTestament === 'old' && styles.filterChipTextActive]}
          >
            AT ({oldTestamentBooks.length})
          </Chip>
          <Chip
            selected={selectedTestament === 'new'}
            onPress={() => setSelectedTestament('new')}
            style={[styles.filterChip, selectedTestament === 'new' && styles.filterChipActive]}
            textStyle={[styles.filterChipText, selectedTestament === 'new' && styles.filterChipTextActive]}
          >
            NT ({newTestamentBooks.length})
          </Chip>
        </View>

        {deuteroVersionId && !deuteroDownloaded && (
          <View style={styles.deuteroCard}>
            <Text style={styles.deuteroTitle}>Libros deuterocanónicos</Text>
            <Text style={styles.deuteroText}>
              La edición de {deuteroVersionName} los incluye (Tobías, Judit,
              Sabiduría, Eclesiástico, Baruc, Macabeos…). Se descargan como
              módulo separado; no forman parte de los 66 libros.
            </Text>
            {deuteroError ? (
              <Text style={styles.deuteroError}>{deuteroError}</Text>
            ) : null}
            <Button
              mode="contained"
              onPress={handleDownloadDeutero}
              loading={deuteroBusy}
              disabled={deuteroBusy}
              style={styles.deuteroButton}
            >
              {deuteroBusy
                ? `Descargando… ${deuteroProgress}%`
                : 'Descargar deuterocanónicos'}
            </Button>
          </View>
        )}

        <SectionList
          sections={getSections()}
          renderItem={renderRow}
          renderSectionHeader={renderSectionHeader}
          keyExtractor={(item, index) => `row-${index}-${item.map(b => b.id).join('-')}`}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="book-search" size={60} color={colors.textMuted} />
              <Text style={styles.emptyText}>No se encontraron libros</Text>
            </View>
          }
        />

        <VersionPickerModal
          visible={versionPickerVisible}
          selectedVersion={activeVersionId}
          onSelect={async (id) => {
            await selectVersion(id);
            // La sección deuterocanónica depende de la versión activa.
            loadDeutero();
          }}
          onClose={() => setVersionPickerVisible(false)}
        />
      </View>
    </MainLayout>
  );
}

const HORIZONTAL_PADDING = 16;
const CARD_GAP = 12;
const cardWidth = (width - (HORIZONTAL_PADDING * 2) - CARD_GAP) / 2;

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
  headerSection: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  pageSubtitle: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 4,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  searchBar: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 0,
  },
  searchInput: {
    color: colors.text,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  filterChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  filterChipText: {
    color: colors.textMuted,
  },
  filterChipTextActive: {
    color: colors.accent,
  },
  sectionHeader: {
    width: width - 32,
    marginBottom: 12,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: 8,
  },
  sectionLine: {
    height: 1,
    backgroundColor: colors.border,
  },
  listContent: {
    padding: 16,
    paddingTop: 8,
  },
  rowContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  bookCard: {
    width: cardWidth,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  bookCardPlaceholder: {
    width: cardWidth,
  },
  bookCardGradient: {
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  bookName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.text,
    textAlign: 'center',
  },
  bookChapters: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 4,
  },
  deuteroCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  deuteroTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 6,
  },
  deuteroText: {
    fontSize: 13,
    color: colors.textMuted,
    marginBottom: 10,
  },
  deuteroError: {
    fontSize: 13,
    color: colors.danger,
    marginBottom: 10,
  },
  deuteroButton: {
    marginTop: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    width: width - 32,
  },
  emptyText: {
    marginTop: 16,
    color: colors.textMuted,
    fontSize: 16,
  },
});
