import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Keyboard, TouchableOpacity } from 'react-native';
import { Text, TextInput, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { BibleService } from '../services/BibleService';
import { databaseService, SearchHit } from '../services/DatabaseService';
import { parseReference, normalizeName } from '../utils/reference';
import { getVersionById } from '../constants/bibleVersions';
import { useTheme, READING_FONT_FAMILY } from '../theme/ThemeContext';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import MainLayout from '../components/MainLayout';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const POPULAR_SEARCHES = ['amor', 'fe', 'esperanza', 'salvación', 'gracia', 'paz'];

/** Resalta las palabras buscadas dentro del texto (comparación sin acentos). */
function HighlightedText({ text, query, style, highlightStyle, numberOfLines }: {
  text: string;
  query: string;
  style: any;
  highlightStyle: any;
  numberOfLines?: number;
}) {
  const words = query.split(/\s+/).filter(Boolean).map((w) => normalizeName(w));
  if (words.length === 0) return <Text style={style} numberOfLines={numberOfLines}>{text}</Text>;
  const parts = text.split(/(\s+)/);
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {parts.map((part, i) => {
        const isWord = words.includes(normalizeName(part));
        return (
          <Text key={i} style={isWord ? highlightStyle : undefined}>
            {part}
          </Text>
        );
      })}
    </Text>
  );
}

/**
 * Buscar (Fase 1): primero intenta interpretar la entrada como
 * referencia («Juan 3:16») y salta directo; si no, busca con FTS5 en
 * todas las versiones presentes, sin importar acentos ni apóstrofos,
 * con la palabra encontrada resaltada.
 */
export default function SearchScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { colors } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchedTerm, setSearchedTerm] = useState('');

  const navigateToVerse = (book: string, chapter: number, verse: number) => {
    navigation.navigate('MainTabs', {
      screen: 'BibleTab',
      params: {
        screen: 'Verses',
        params: { book, chapter, initialVerse: verse },
      },
    } as any);
  };

  const handleSearch = async (query?: string) => {
    const searchTerm = (query ?? searchQuery).trim();
    if (!searchTerm) return;

    setSearchQuery(searchTerm);
    Keyboard.dismiss();
    setLoading(true);
    setHasSearched(true);
    setSearchedTerm(searchTerm);

    try {
      // 1) ¿Es una referencia? Salto directo.
      const books = await BibleService.getBooks();
      const ref = parseReference(searchTerm, books);
      if (ref) {
        setHits([]);
        setLoading(false);
        navigateToVerse(ref.book.name, ref.chapter, ref.verse ?? 1);
        return;
      }
      // 2) Búsqueda de texto completo FTS5 (nativo) o respaldo web.
      if (databaseService.isReady()) {
        setHits(await databaseService.searchFTS(searchTerm));
      } else {
        const results = await BibleService.searchVerses(searchTerm);
        setHits(results.map((r: any) => ({
          ...r,
          versionField: 'text_tzotzil',
          versionId: 'tzotzil',
        })));
      }
    } catch (error) {
      console.error('Error searching verses:', error);
      setHits([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout title="Buscar">
      <View style={styles.container}>
        <View style={styles.headerSection}>
          <MaterialCommunityIcons name="magnify" size={28} color={colors.system} />
          <Text style={[styles.pageTitle, { color: colors.text }]}>Búsqueda bíblica</Text>
          <Text style={[styles.pageSubtitle, { color: colors.textMuted }]}>
            Busca por palabra o escribe una referencia, como «Juan 3:16»
          </Text>
        </View>

        <View style={[styles.searchContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <TextInput
            mode="outlined"
            placeholder="Palabra, frase o referencia..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
            returnKeyType="search"
            onSubmitEditing={() => handleSearch()}
            placeholderTextColor={colors.textMuted}
            textColor={colors.text}
            outlineColor={colors.border}
            activeOutlineColor={colors.system}
            left={<TextInput.Icon icon="magnify" color={colors.system} />}
            right={searchQuery ? (
              <TextInput.Icon
                icon="close-circle"
                color={colors.textMuted}
                onPress={() => {
                  setSearchQuery('');
                  setHits([]);
                  setHasSearched(false);
                }}
              />
            ) : undefined}
          />
          <TouchableOpacity
            style={[
              styles.searchButton,
              { backgroundColor: colors.accentFill },
              (!searchQuery.trim() || loading) && styles.searchButtonDisabled,
            ]}
            onPress={() => handleSearch()}
            disabled={loading || !searchQuery.trim()}
          >
            <Text style={[styles.searchButtonText, { color: colors.accentOnFill }]}>Buscar</Text>
          </TouchableOpacity>
        </View>

        {!hasSearched && (
          <View style={styles.suggestionsContainer}>
            <Text style={[styles.suggestionsTitle, { color: colors.textMuted }]}>Búsquedas populares:</Text>
            <View style={styles.chipsContainer}>
              {POPULAR_SEARCHES.map((term) => (
                <TouchableOpacity
                  key={term}
                  style={[styles.suggestionChip, { borderColor: colors.system, backgroundColor: colors.systemSoft }]}
                  onPress={() => handleSearch(term)}
                >
                  <MaterialCommunityIcons name="magnify" size={14} color={colors.system} />
                  <Text style={[styles.suggestionText, { color: colors.system }]}>{term}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.system} />
            <Text style={[styles.loadingText, { color: colors.textMuted }]}>Buscando...</Text>
          </View>
        ) : (
          <ScrollView
            style={styles.resultsContainer}
            contentContainerStyle={styles.resultsContent}
            showsVerticalScrollIndicator={false}
          >
            {hasSearched && hits.length > 0 && (
              <Text style={[styles.resultsCount, { color: colors.textMuted }]}>
                {hits.length} resultado{hits.length === 1 ? '' : 's'} para «{searchedTerm}»
              </Text>
            )}

            {hits.map((hit, index) => (
              <TouchableOpacity
                key={`${hit.versionField}-${hit.book_id}-${hit.chapter}-${hit.verse}-${index}`}
                style={[styles.resultCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => navigateToVerse(hit.book_name, hit.chapter, hit.verse)}
                activeOpacity={0.7}
              >
                <View style={styles.resultHeader}>
                  <View style={[styles.referenceBadge, { backgroundColor: colors.systemSoft }]}>
                    <MaterialCommunityIcons name="bookmark" size={14} color={colors.system} />
                    <Text style={[styles.referenceText, { color: colors.system }]}>
                      {hit.book_name} {hit.chapter}:{hit.verse}
                    </Text>
                  </View>
                  <Text style={[styles.versionLabel, { color: colors.textMuted }]}>
                    {getVersionById(hit.versionId)?.shortName || hit.versionId}
                  </Text>
                </View>
                <HighlightedText
                  text={hit.text}
                  query={searchedTerm}
                  style={[styles.verseText, { color: colors.text, fontFamily: READING_FONT_FAMILY }]}
                  highlightStyle={[styles.highlight, { color: colors.system }]}
                  numberOfLines={3}
                />
              </TouchableOpacity>
            ))}

            {hasSearched && hits.length === 0 && !loading && (
              <View style={[styles.noResultsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <MaterialCommunityIcons name="file-search-outline" size={56} color={colors.textMuted} />
                <Text style={[styles.noResultsTitle, { color: colors.text }]}>Sin resultados</Text>
                <Text style={[styles.noResultsText, { color: colors.textMuted }]}>
                  No se encontraron versículos para «{searchedTerm}»
                </Text>
                <Text style={[styles.noResultsHint, { color: colors.textMuted }]}>
                  Prueba con una sola palabra, o una referencia como «Salmos 23:1»
                </Text>
              </View>
            )}
          </ScrollView>
        )}
      </View>
    </MainLayout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerSection: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8, alignItems: 'center' },
  pageTitle: { fontSize: 22, fontWeight: 'bold', marginTop: 8 },
  pageSubtitle: { fontSize: 14, marginTop: 4, textAlign: 'center' },
  searchContainer: {
    margin: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  searchInput: { backgroundColor: 'transparent', marginBottom: 12 },
  searchButton: {
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  searchButtonDisabled: { opacity: 0.4 },
  searchButtonText: { fontWeight: 'bold', fontSize: 16 },
  suggestionsContainer: { paddingHorizontal: 16, marginBottom: 16 },
  suggestionsTitle: { fontSize: 14, marginBottom: 12, fontWeight: '500' },
  chipsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    minHeight: 40,
  },
  suggestionText: { marginLeft: 6, fontSize: 14, fontWeight: '600' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 16, fontSize: 16 },
  resultsContainer: { flex: 1 },
  resultsContent: { padding: 16, paddingTop: 0 },
  resultsCount: { fontSize: 14, marginBottom: 16, fontStyle: 'italic' },
  resultCard: {
    marginBottom: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  referenceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  referenceText: { fontWeight: 'bold', marginLeft: 6, fontSize: 13 },
  versionLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  verseText: { fontSize: 15, lineHeight: 23 },
  highlight: { fontWeight: '800' },
  noResultsCard: {
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 20,
    alignItems: 'center',
    padding: 36,
  },
  noResultsTitle: { fontSize: 20, fontWeight: 'bold', marginTop: 16 },
  noResultsText: { fontSize: 15, marginTop: 8, textAlign: 'center' },
  noResultsHint: { fontSize: 13, marginTop: 8, textAlign: 'center' },
});
