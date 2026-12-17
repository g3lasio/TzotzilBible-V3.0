/**
 * DeuteroScreen — Lectura de un libro deuterocanónico (bloque E).
 *
 * Pantalla sencilla y temática (mismos temas cálidos y serif de lectura
 * que el resto de la app): selector de capítulos en pastillas grandes y
 * el capítulo en texto corrido por versículo. El texto sale de las
 * tablas deuterocanónicas de la misma bible.db (DeuteroService),
 * nunca de la base de los 66.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { Text } from 'react-native-paper';
import type { RouteProp } from '@react-navigation/native';
import { useRoute } from '@react-navigation/native';
import MainLayout from '../components/MainLayout';
import { deuteroService, type DeuteroVerse } from '../services/DeuteroService';
import { useTheme, READING_FONT_FAMILY } from '../theme/ThemeContext';
import type { BibleStackParamList } from '../types/navigation';

type RouteProps = RouteProp<BibleStackParamList, 'Deutero'>;

export default function DeuteroScreen() {
  const route = useRoute<RouteProps>();
  const { versionId, versionName, bookId, bookName, chapters } = route.params;
  const theme = useTheme();
  const { colors } = theme;
  const [chapter, setChapter] = useState(1);
  const [verses, setVerses] = useState<DeuteroVerse[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (ch: number) => {
    setLoading(true);
    const rows = await deuteroService.getVerses(versionId, bookId, ch);
    setVerses(rows);
    setLoading(false);
  }, [versionId, bookId]);

  useEffect(() => { load(chapter); }, [chapter, load]);

  return (
    <MainLayout title={bookName}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Libro deuterocanónico · {versionName}
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chapterBar}
          contentContainerStyle={styles.chapterBarContent}
        >
          {Array.from({ length: chapters }, (_, i) => i + 1).map((ch) => {
            const active = ch === chapter;
            return (
              <TouchableOpacity
                key={ch}
                onPress={() => setChapter(ch)}
                style={[
                  styles.chapterChip,
                  {
                    backgroundColor: active ? colors.accent : colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={{
                  color: active ? colors.background : colors.text,
                  fontWeight: active ? 'bold' : 'normal',
                  fontSize: 15,
                }}>
                  {ch}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={colors.system} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.textContent}>
            {verses.map((v) => (
              <Text
                key={v.verse}
                style={[
                  styles.verse,
                  {
                    color: colors.text,
                    fontSize: theme.fontSize,
                    lineHeight: theme.lineHeight,
                    fontFamily: READING_FONT_FAMILY,
                  },
                ]}
              >
                <Text style={[styles.verseNum, { color: colors.system }]}>
                  {v.verse}{'  '}
                </Text>
                {v.text}
              </Text>
            ))}
            {verses.length === 0 && (
              <Text style={[styles.empty, { color: colors.textMuted }]}>
                Este capítulo no está en el módulo incluido de esta versión.
              </Text>
            )}
          </ScrollView>
        )}
      </View>
    </MainLayout>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  subtitle: { paddingHorizontal: 16, paddingTop: 12, fontSize: 13 },
  chapterBar: { maxHeight: 56, marginTop: 8 },
  chapterBarContent: { paddingHorizontal: 16, alignItems: 'center', gap: 8 },
  chapterChip: {
    minWidth: 48, height: 48, borderRadius: 24, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10,
  },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  textContent: { padding: 20, paddingBottom: 48 },
  verse: { marginBottom: 10 },
  verseNum: { fontWeight: 'bold' },
  empty: { fontSize: 15, textAlign: 'center', marginTop: 32 },
});
