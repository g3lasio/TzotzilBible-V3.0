import React, { useMemo, useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Image } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import MainLayout from '../components/MainLayout';
import { FONTS, APP_VERSION } from '../config';
import { BIBLE_VERSIONS } from '../constants/bibleVersions';
import { versionManager, VersionReality } from '../services/VersionManager';
import { useTheme, ThemeColors } from '../theme/ThemeContext';

export default function AboutScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  // 7.1.5: estado REAL por versión (conteo en bible.db), no la bandera
  // fija del catálogo: «Lista ✓ N» solo si la base lo confirma.
  const [realities, setRealities] = useState<Map<string, VersionReality>>(new Map());
  useEffect(() => {
    let alive = true;
    versionManager.refreshRealStatus()
      .then((map) => { if (alive) setRealities(new Map(map)); })
      .catch(() => {});
    const unsub = versionManager.subscribe(() => {
      const next = new Map<string, VersionReality>();
      for (const v of BIBLE_VERSIONS) next.set(v.id, versionManager.getVersionStatus(v.id));
      if (alive) setRealities(next);
    });
    return () => { alive = false; unsub(); };
  }, []);

  const sections = [
    {
      icon: 'heart-outline',
      title: 'Nuestro Propósito',
      body: 'Esta aplicación fue creada con el propósito de preservar, estudiar y compartir las Sagradas Escrituras mediante el uso responsable de la tecnología moderna.',
    },
    {
      icon: 'account-outline',
      title: 'Desarrollador',
      body: 'Desarrollada por G. Sánchez G., la app integra un trabajo cuidadoso de traducción semántica al idioma tzotzil, buscando mantener la fidelidad doctrinal, el contexto bíblico y la intención teológica del texto original, respetando la profundidad espiritual y cultural de la lengua.',
    },
    {
      icon: 'office-building-outline',
      title: 'Quién la hace',
      body: 'Tzotzil Bible es desarrollada y publicada por Chyrris Technologies LLC. Todo el contenido de esta pantalla — y de la app — vive dentro de la aplicación: no necesitas salir a ninguna web para conocer el proyecto.',
    },
    {
      icon: 'book-open-page-variant-outline',
      title: 'Funcionalidades',
      body: 'El sistema permite la lectura y comparación de versiones bíblicas en paralelo, facilitando el estudio serio de la Palabra. A esto se suma Nevin, una inteligencia artificial avanzada diseñada como asistente bíblico, capaz de guiar al usuario en el análisis, comprensión y reflexión teológica de las Escrituras.',
    },
    {
      icon: 'creation',
      title: 'Nuestra Visión',
      body: 'Este proyecto une teología, lenguaje y tecnología, con un compromiso claro hacia la verdad bíblica, la excelencia técnica y una experiencia de estudio profunda y significativa.',
    },
    {
      icon: 'book-account-outline',
      title: '¿Por qué se llama Nevin?',
      body: 'El asistente bíblico de esta app lleva el nombre de John Nevin Andrews (1829–1883), uno de los eruditos bíblicos más notables de su siglo: dominaba las lenguas originales de la Escritura, escribió la historia definitiva del sábado bíblico y en 1874 fue el primer misionero oficial que su iglesia envió al extranjero. Nevin honra ese legado: estudio riguroso, amor por la verdad y servicio a los demás.',
    },
  ];

  return (
    <MainLayout title="Acerca de Nosotros" showBackButton safeBottom>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>

        <View style={styles.heroSection}>
          <View style={styles.logoContainer}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.appLogo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.appName}>Tzotzil Bible</Text>
          <Text style={styles.versionText}>Versión {APP_VERSION}</Text>
          <View style={styles.divider} />
        </View>

        {sections.map((s) => (
          <View key={s.title} style={styles.contentCard}>
            <View style={styles.cardBody}>
              <View style={styles.sectionHeader}>
                <MaterialCommunityIcons name={s.icon as any} size={24} color={colors.system} />
                <Text style={styles.sectionTitle}>{s.title}</Text>
              </View>
              <Text style={styles.paragraph}>{s.body}</Text>
            </View>
          </View>
        ))}

        {/* Versiones y atribuciones: se lee del catálogo real de la app
            (src/constants/bibleVersions.ts) — nombres, cobertura y las
            notas/atribuciones que cada versión ya declara (p. ej. la VBL,
            CC BY-SA 4.0 de Free Bible Ministry). Nada se inventa aquí. */}
        <View style={styles.contentCard}>
          <View style={styles.cardBody}>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="bookshelf" size={24} color={colors.system} />
              <Text style={styles.sectionTitle}>Versiones y atribuciones</Text>
            </View>
            {BIBLE_VERSIONS.map((v) => {
              const reality = realities.get(v.id);
              const realLabel = !reality || reality.status === 'unknown'
                ? ' · Revisando…'
                : reality.status === 'ready'
                  ? ` · Lista en tu teléfono ✓ ${reality.realCount.toLocaleString('es-MX')} versículos`
                  : reality.status === 'installing'
                    ? ' · Preparándose…'
                    : reality.status === 'partial'
                      ? ` · Incompleta (${reality.realCount.toLocaleString('es-MX')} de ${reality.expected.toLocaleString('es-MX')}) — se repara sola al abrir la app`
                      : ' · Aún no preparada — se prepara al abrir la app o al tocarla en el selector';
              return (
                <View key={v.id} style={styles.versionRow}>
                  <Text style={styles.versionName}>
                    {v.name} ({v.shortName})
                    {typeof v.coverage === 'number' ? ` · ${v.coverage}%` : ''}
                    {realLabel}
                  </Text>
                  {v.dataNote ? <Text style={styles.versionNote}>{v.dataNote}</Text> : null}
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.footerSection}>
          <View style={styles.footerDivider} />
          <Text style={styles.footerText}>Soli Deo Gloria</Text>
          {/* Logo oficial de Chyrris Technologies (assets/branding/,
              entregado por el dueño dic-2026). Trae fondo blanco: va
              sobre tarjeta clara fija, igual en tema claro y oscuro. */}
          <View style={styles.brandCard}>
            <Image
              source={require('../../assets/branding/chyrris-logo.png')}
              style={styles.brandLogo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.poweredBy}>Powered by Chyrris Technologies LLC</Text>
        </View>

      </ScrollView>
    </MainLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 24,
    paddingTop: 8,
  },
  logoContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: colors.border,
  },
  appLogo: {
    width: 70,
    height: 70,
  },
  appName: {
    fontSize: 28,
    fontFamily: FONTS.bold,
    color: colors.system,
    letterSpacing: 2,
  },
  divider: {
    width: 60,
    height: 2,
    backgroundColor: colors.system,
    marginTop: 16,
    borderRadius: 1,
  },
  contentCard: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardBody: {
    padding: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginLeft: 12,
    letterSpacing: 0.5,
  },
  paragraph: {
    fontSize: 15,
    lineHeight: 24,
    color: colors.textMuted,
    textAlign: 'justify',
  },
  footerSection: {
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 40,
    paddingVertical: 24,
  },
  footerDivider: {
    width: 40,
    height: 2,
    backgroundColor: colors.system,
    marginBottom: 16,
    borderRadius: 1,
  },
  footerText: {
    fontSize: 14,
    fontStyle: 'italic',
    color: colors.system,
    letterSpacing: 1,
  },
  versionText: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 6,
  },
  versionRow: {
    marginBottom: 12,
  },
  versionName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    lineHeight: 20,
  },
  versionNote: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.textMuted,
    marginTop: 2,
  },
  brandCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  brandLogo: {
    width: 230,
    height: 74,
  },
  poweredBy: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 10,
  },
});
