import React, { useMemo } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text } from 'react-native-paper';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import MainLayout from '../components/MainLayout';
import { FONTS } from '../config';
import { useTheme, ThemeColors } from '../theme/ThemeContext';
import { LEGAL_DOCS, LegalDocId } from '../data/legalContent';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Legal'>;

/**
 * Pantalla legal nativa (7.1.8): Política de Privacidad, Términos de
 * Servicio y Aviso Legal se leen DENTRO de la app — sin enlaces
 * externos (orden del dueño, 17-dic-2026). El texto vive en
 * src/data/legalContent.ts.
 */
export default function LegalScreen({ route }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const docId: LegalDocId = route.params?.doc ?? 'privacy';
  const doc = LEGAL_DOCS[docId];

  return (
    <MainLayout title={doc.title} showBackButton safeBottom>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.docTitle}>{doc.title}</Text>
          <Text style={styles.docSubtitle}>{doc.subtitle}</Text>
          <Text style={styles.docUpdated}>{doc.updated}</Text>
        </View>

        {doc.intro ? (
          <View style={styles.card}>
            <Text style={styles.bodyText}>{doc.intro}</Text>
          </View>
        ) : null}

        {doc.sections.map((section) => (
          <View key={section.heading} style={styles.card}>
            <Text style={styles.sectionHeading}>{section.heading}</Text>
            {section.paragraphs.map((p, i) => (
              <Text key={i} style={styles.bodyText}>{p}</Text>
            ))}
            {section.bullets?.map((b, i) => (
              <View key={i} style={styles.bulletRow}>
                <Text style={styles.bulletMark}>•</Text>
                <Text style={styles.bulletText}>{b}</Text>
              </View>
            ))}
          </View>
        ))}

        {doc.closing ? <Text style={styles.closing}>{doc.closing}</Text> : null}
        <View style={styles.bottomSpacer} />
      </ScrollView>
    </MainLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { alignItems: 'center', marginBottom: 20, paddingTop: 8 },
  docTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    fontFamily: FONTS.bold,
    textAlign: 'center',
    marginBottom: 6,
  },
  docSubtitle: { fontSize: 14, color: colors.system, textAlign: 'center', marginBottom: 6 },
  docUpdated: { fontSize: 12, color: colors.textMuted, fontStyle: 'italic', textAlign: 'center' },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 18,
    marginBottom: 14,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 10,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 22,
    color: colors.textMuted,
    marginBottom: 10,
  },
  bulletRow: { flexDirection: 'row', marginBottom: 8, paddingRight: 4 },
  bulletMark: { fontSize: 14, lineHeight: 22, color: colors.system, marginRight: 8 },
  bulletText: { flex: 1, fontSize: 14, lineHeight: 22, color: colors.textMuted },
  closing: {
    fontSize: 14,
    color: colors.system,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 4,
  },
  bottomSpacer: { height: 40 },
});
