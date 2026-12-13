import React, { useCallback, useState } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import MainLayout from '../components/MainLayout';
import { userDataService, Bookmark, HistoryEntry } from '../services/UserDataService';
import { getVersionById } from '../constants/bibleVersions';
import { useTheme, READING_FONT_FAMILY } from '../theme/ThemeContext';
import type { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type Tab = 'marcadores' | 'historial';

/**
 * Marcadores e Historial (Fase 1): dos vistas en una pantalla.
 * Tocar un registro salta al versículo en «Leer».
 */
export default function BookmarksScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { colors } = useTheme();
  const [tab, setTab] = useState<Tab>('marcadores');
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const load = useCallback(async () => {
    const [b, h] = await Promise.all([
      userDataService.listBookmarks(),
      userDataService.listHistory(),
    ]);
    setBookmarks(b);
    setHistory(h);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const goTo = (book: string, chapter: number, verse: number) => {
    navigation.navigate('MainTabs', {
      screen: 'BibleTab',
      params: { screen: 'Verses', params: { book, chapter, initialVerse: verse } },
    } as any);
  };

  const confirmRemoveBookmark = (b: Bookmark) => {
    Alert.alert(
      'Quitar marcador',
      `${b.book_name} ${b.chapter}:${b.verse}`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Quitar',
          style: 'destructive',
          onPress: async () => {
            await userDataService.removeBookmark(b.book_id, b.chapter, b.verse, b.version_id);
            load();
          },
        },
      ]
    );
  };

  const confirmClearHistory = () => {
    Alert.alert('Borrar historial', 'Se borrará todo tu historial de lectura.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => { await userDataService.clearHistory(); load(); },
      },
    ]);
  };

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) +
      ' · ' + d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
  };

  return (
    <MainLayout title="Marcadores" safeBottom>
      <View style={styles.container}>
        <View style={[styles.segmentBar, { backgroundColor: colors.surfaceAlt }]}>
          {(['marcadores', 'historial'] as Tab[]).map((t) => (
            <TouchableOpacity
              key={t}
              style={[
                styles.segmentButton,
                tab === t && { backgroundColor: colors.surface, borderColor: colors.accent, borderWidth: 1 },
              ]}
              onPress={() => setTab(t)}
            >
              <MaterialCommunityIcons
                name={t === 'marcadores' ? 'bookmark-multiple' : 'history'}
                size={20}
                color={tab === t ? colors.accent : colors.textMuted}
              />
              <Text style={[styles.segmentText, { color: tab === t ? colors.accent : colors.textMuted }]}>
                {t === 'marcadores' ? 'Marcadores' : 'Historial'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          {tab === 'marcadores' && (
            bookmarks.length === 0 ? (
              <View style={styles.emptyBox}>
                <MaterialCommunityIcons name="bookmark-outline" size={56} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>Sin marcadores todavía</Text>
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                  Al leer, toca un versículo y elige «Marcar» para guardarlo aquí.
                </Text>
              </View>
            ) : (
              bookmarks.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  onPress={() => goTo(b.book_name, b.chapter, b.verse)}
                  onLongPress={() => confirmRemoveBookmark(b)}
                  activeOpacity={0.75}
                >
                  <View style={styles.cardHeader}>
                    <Text style={[styles.refText, { color: colors.system }]}>
                      {b.book_name} {b.chapter}:{b.verse}
                    </Text>
                    <Text style={[styles.versionChip, { color: colors.textMuted }]}>
                      {getVersionById(b.version_id)?.shortName || b.version_id}
                    </Text>
                  </View>
                  {!!b.text && (
                    <Text
                      style={[styles.verseText, { color: colors.text, fontFamily: READING_FONT_FAMILY }]}
                      numberOfLines={3}
                    >
                      {b.text}
                    </Text>
                  )}
                  <Text style={[styles.dateText, { color: colors.textMuted }]}>{formatDate(b.created_at)}</Text>
                </TouchableOpacity>
              ))
            )
          )}

          {tab === 'historial' && (
            <>
              {history.length > 0 && (
                <TouchableOpacity style={styles.clearRow} onPress={confirmClearHistory}>
                  <MaterialCommunityIcons name="delete-outline" size={18} color={colors.danger} />
                  <Text style={[styles.clearText, { color: colors.danger }]}>Borrar historial</Text>
                </TouchableOpacity>
              )}
              {history.length === 0 ? (
                <View style={styles.emptyBox}>
                  <MaterialCommunityIcons name="history" size={56} color={colors.textMuted} />
                  <Text style={[styles.emptyTitle, { color: colors.text }]}>Sin historial todavía</Text>
                  <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                    Los capítulos que leas aparecerán aquí.
                  </Text>
                </View>
              ) : (
                history.map((h) => (
                  <TouchableOpacity
                    key={h.id}
                    style={[styles.historyRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    onPress={() => goTo(h.book_name, h.chapter, h.verse)}
                    activeOpacity={0.75}
                  >
                    <MaterialCommunityIcons name="book-open-page-variant" size={22} color={colors.system} />
                    <View style={styles.historyTexts}>
                      <Text style={[styles.refText, { color: colors.text }]}>
                        {h.book_name} {h.chapter}:{h.verse}
                      </Text>
                      <Text style={[styles.dateText, { color: colors.textMuted }]}>{formatDate(h.viewed_at)}</Text>
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
                  </TouchableOpacity>
                ))
              )}
            </>
          )}
        </ScrollView>
      </View>
    </MainLayout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  segmentBar: {
    flexDirection: 'row',
    margin: 16,
    marginBottom: 8,
    borderRadius: 14,
    padding: 4,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    minHeight: 48,
  },
  segmentText: { fontSize: 15, fontWeight: '700', marginLeft: 8 },
  listContent: { padding: 16, paddingTop: 8 },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  refText: { fontSize: 15, fontWeight: '700' },
  versionChip: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  verseText: { fontSize: 15, lineHeight: 23 },
  dateText: { fontSize: 12, marginTop: 8 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    minHeight: 60,
  },
  historyTexts: { flex: 1, marginLeft: 12 },
  clearRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', paddingVertical: 8, marginBottom: 4 },
  clearText: { fontSize: 13, fontWeight: '600', marginLeft: 6 },
  emptyBox: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginTop: 16 },
  emptyText: { fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 },
});
