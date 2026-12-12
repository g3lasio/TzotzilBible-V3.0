/**
 * MayordomoCard — la tarjeta del devocional MAYORDOMO.
 *
 * Diseño aprobado (ejemplo-tarjeta-random-v3): fondo fotográfico del banco,
 * panel de cristal oscuro con esquinas doradas, marca mínima arriba
 * (llave dorada + MAYORDOMO), versículo protagonista, lección y cierre en
 * dorado; la fecha vive SOLO en la esquina inferior derecha, en serif
 * itálica (arriba no se repite).
 *
 * Variantes: «full» para la pantalla de la sección (y para capturar la
 * imagen al compartir) y «compact» para el Inicio.
 */
import React from 'react';
import { View, StyleSheet, Image, ImageBackground, useWindowDimensions } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { DevocionalCard } from '../services/DevocionalService';
import {
  fondoUrl,
  localTodayISO,
  DEVOCIONAL_FIRST_DATE,
  DEVOCIONAL_LAST_DATE,
} from '../services/DevocionalService';

/**
 * Etiqueta discreta cuando la tarjeta es un adelanto fuera del año.
 * Se deriva de las fechas además del flag `preview` del servidor: la
 * caché del mes se reescribe con las tarjetas crudas (sin flag), así que
 * la tarjeta del 1-ene vista antes de que empiece el año — o la del
 * 31-dic vista después del cierre — siempre se reconoce como adelanto.
 */
function PreviewTag({ card }: { card: DevocionalCard }) {
  const today = localTodayISO();
  const isPreview = !!card.preview
    || (card.fecha === DEVOCIONAL_FIRST_DATE && today < DEVOCIONAL_FIRST_DATE)
    || (card.fecha === DEVOCIONAL_LAST_DATE && today > DEVOCIONAL_LAST_DATE);
  if (!isPreview) return null;
  const text = card.fecha === DEVOCIONAL_FIRST_DATE
    ? 'ADELANTO · Comienza el 1 de enero'
    : 'ADELANTO';
  return (
    <View style={styles.previewTag}>
      <Text style={styles.previewTagText}>{text}</Text>
    </View>
  );
}
import { READING_FONT_FAMILY } from '../theme/ThemeContext';

const GOLD = '#d4af37';
const GOLD_LIGHT = '#e9cf8a';
const GLASS = 'rgba(8, 12, 18, 0.84)';

const MONTHS_SHORT = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** «21 · ENE · 2027» — la fecha de la esquina. */
export function mayordomoCornerDate(fecha: string): string {
  const [y, m, d] = fecha.split('-').map(Number);
  return `${d} · ${MONTHS_SHORT[(m - 1 + 12) % 12]} · ${y}`;
}

/** «Jueves 21 de enero de 2027». */
export function mayordomoLongDate(fecha: string): string {
  const [y, m, d] = fecha.split('-').map(Number);
  const wd = WEEKDAYS[new Date(y, m - 1, d).getDay()];
  return `${wd} ${d} de ${MONTHS_LONG[(m - 1 + 12) % 12]} de ${y}`;
}

/** Separa la lección en cuerpo + frase de cierre (la última oración). */
export function splitLesson(leccion: string): { body: string; closing: string } {
  const text = (leccion || '').trim();
  const idx = text.lastIndexOf('. ');
  if (idx > 40 && idx < text.length - 10) {
    return { body: text.slice(0, idx + 1).trim(), closing: text.slice(idx + 2).trim() };
  }
  return { body: text, closing: '' };
}

/** Esquinas doradas del panel de cristal (el lenguaje de la familia MAYORDOMO). */
function GoldCorners() {
  return (
    <>
      <View style={[styles.corner, styles.cTL]} />
      <View style={[styles.corner, styles.cTR]} />
      <View style={[styles.corner, styles.cBL]} />
      <View style={[styles.corner, styles.cBR]} />
    </>
  );
}

export function MayordomoBrand({ small = false }: { small?: boolean }) {
  return (
    <View style={styles.brand}>
      <View style={[styles.brandCircle, small && styles.brandCircleSm]}>
        <Image
          source={require('../../assets/mayordomo-key.png')}
          style={small ? styles.brandKeySm : styles.brandKey}
          resizeMode="cover"
        />
      </View>
      <Text style={[styles.brandName, small && styles.brandNameSm]}>MAYORDOMO</Text>
    </View>
  );
}

interface FullProps {
  card: DevocionalCard;
  streak?: number;
}

/** Tarjeta completa a pantalla entera (también es la vista que se captura al compartir). */
export function MayordomoCardFull({ card, streak = 0 }: FullProps) {
  const { body, closing } = splitLesson(card.leccion);
  const { height } = useWindowDimensions();
  // Densidad compacta en pantallas bajas: la tarjeta nunca se corta.
  const tight = height < 740;
  return (
    <View style={styles.fullRoot}>
      <ImageBackground source={{ uri: fondoUrl(card) }} style={styles.fullBg} resizeMode="cover">
        <View style={styles.fullVeil} />
        <View style={[styles.fullTop, tight && styles.fullTopTight]}>
          <MayordomoBrand />
        </View>
        <View style={[styles.panel, styles.panelFull, tight && styles.panelTight]}>
          <GoldCorners />
          <PreviewTag card={card} />
          <Text style={styles.theme}>{card.semana_tema}</Text>
          {!!card.semana_subtitulo && (
            <Text style={styles.subtitle}>{card.semana_subtitulo}</Text>
          )}
          <View style={[styles.rule, tight && styles.ruleTight]} />
          <Text style={[styles.verse, tight && styles.verseTight]}>«{card.versiculo_texto}»</Text>
          <Text style={styles.reference}>{card.versiculo_referencia.toUpperCase()}</Text>
          {!!body && <Text style={[styles.lesson, tight && styles.lessonTight]}>{body}</Text>}
          {!!closing && <Text style={[styles.closing, tight && styles.closingTight]}>{closing}</Text>}
          {/* Fila inferior EN FLUJO (no absoluta): la racha a la izquierda y
              la fecha en la esquina inferior derecha del panel, en serif
              itálica. En flujo, el panel crece con el contenido y esta fila
              jamás se monta sobre la lección en pantallas bajas. */}
          <View style={styles.fullBottom}>
            {streak > 0 ? (
              <View style={styles.streakRow}>
                <MaterialCommunityIcons name="fire" size={15} color={GOLD_LIGHT} />
                <Text style={styles.streakText}>RACHA · {streak} {streak === 1 ? 'DÍA' : 'DÍAS'}</Text>
              </View>
            ) : (
              <View />
            )}
            <Text style={styles.cornerDate}>{mayordomoCornerDate(card.fecha)}</Text>
          </View>
        </View>
      </ImageBackground>
    </View>
  );
}

interface CompactProps {
  card: DevocionalCard;
}

/** Tarjeta compacta del Inicio: fondo, marca, tema, versículo y referencia. */
export function MayordomoCardCompact({ card }: CompactProps) {
  return (
    <View style={styles.compactRoot}>
      <ImageBackground source={{ uri: fondoUrl(card) }} style={styles.compactBg} resizeMode="cover">
        <View style={styles.compactVeil} />
        <View style={styles.compactBrand}>
          <MayordomoBrand small />
        </View>
        <View style={[styles.panel, styles.panelCompact]}>
          <GoldCorners />
          <PreviewTag card={card} />
          <Text style={[styles.theme, styles.themeCompact]}>{card.semana_tema}</Text>
          <Text style={[styles.verse, styles.verseCompact]}>«{card.versiculo_texto}»</Text>
          <Text style={styles.reference}>{card.versiculo_referencia.toUpperCase()}</Text>
        </View>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  // Marca
  brand: { alignItems: 'center' },
  brandCircle: {
    width: 56, height: 56, borderRadius: 28, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(212,175,55,0.75)', backgroundColor: '#101318',
  },
  brandCircleSm: { width: 40, height: 40, borderRadius: 20 },
  brandKey: { width: 56, height: 56 },
  brandKeySm: { width: 40, height: 40 },
  brandName: { marginTop: 7, fontSize: 12, letterSpacing: 5, color: GOLD_LIGHT, fontWeight: '600' },
  brandNameSm: { marginTop: 5, fontSize: 10, letterSpacing: 4 },
  // Panel de cristal + esquinas
  panel: {
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.6)',
    borderRadius: 6,
    paddingHorizontal: 26,
    paddingVertical: 28,
    alignItems: 'center',
  },
  corner: { position: 'absolute', width: 20, height: 20, borderColor: GOLD },
  cTL: { top: -2, left: -2, borderTopWidth: 2.4, borderLeftWidth: 2.4 },
  cTR: { top: -2, right: -2, borderTopWidth: 2.4, borderRightWidth: 2.4 },
  cBL: { bottom: -2, left: -2, borderBottomWidth: 2.4, borderLeftWidth: 2.4 },
  cBR: { bottom: -2, right: -2, borderBottomWidth: 2.4, borderRightWidth: 2.4 },
  previewTag: {
    borderWidth: 1, borderColor: 'rgba(212,175,55,0.65)', borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 3, marginBottom: 12,
  },
  previewTagText: { fontSize: 9.5, letterSpacing: 1.8, color: GOLD_LIGHT, textAlign: 'center', fontWeight: '600' },
  theme: { fontSize: 15, letterSpacing: 2.8, color: '#ffffff', textAlign: 'center', fontWeight: '600' },
  themeCompact: { fontSize: 12.5, letterSpacing: 2.2 },
  subtitle: {
    marginTop: 6, fontFamily: READING_FONT_FAMILY, fontStyle: 'italic',
    fontSize: 15, color: '#d8c690', textAlign: 'center',
  },
  rule: { width: 58, height: 1, backgroundColor: GOLD, marginVertical: 18 },
  verse: {
    fontFamily: READING_FONT_FAMILY, fontStyle: 'italic',
    fontSize: 23, lineHeight: 32, color: '#ffffff', textAlign: 'center',
  },
  verseCompact: { fontSize: 17.5, lineHeight: 25, marginTop: 8 },
  reference: { marginTop: 13, fontSize: 13, letterSpacing: 2.4, color: GOLD_LIGHT, textAlign: 'center' },
  lesson: { marginTop: 18, fontSize: 15.5, lineHeight: 23, color: '#e8e6df', textAlign: 'justify' },
  closing: {
    marginTop: 13, fontFamily: READING_FONT_FAMILY, fontWeight: '700',
    fontSize: 16.5, lineHeight: 23, color: GOLD_LIGHT, textAlign: 'center',
  },
  panelFull: { marginHorizontal: 20 },
  // Full
  fullRoot: { flex: 1, backgroundColor: '#07090d' },
  fullBg: { flex: 1, justifyContent: 'flex-start' },
  fullVeil: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 8, 12, 0.28)',
  },
  fullTop: { alignItems: 'center', marginTop: 26, marginBottom: 18 },
  fullTopTight: { marginTop: 14, marginBottom: 10 },
  panelTight: { paddingHorizontal: 20, paddingVertical: 18 },
  ruleTight: { marginVertical: 11 },
  verseTight: { fontSize: 19.5, lineHeight: 27 },
  lessonTight: { marginTop: 12, fontSize: 14, lineHeight: 20 },
  closingTight: { marginTop: 9, fontSize: 15, lineHeight: 20 },
  fullBottom: {
    marginTop: 20, columnGap: 12,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  streakText: { fontSize: 11.5, letterSpacing: 2, color: GOLD_LIGHT, fontWeight: '600' },
  cornerDate: {
    fontFamily: READING_FONT_FAMILY, fontStyle: 'italic',
    fontSize: 14.5, letterSpacing: 1.5, color: GOLD_LIGHT,
  },
  // Compact
  compactRoot: { borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(212,175,55,0.65)' },
  compactBg: { paddingTop: 14, paddingHorizontal: 14, paddingBottom: 16 },
  compactVeil: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(5, 8, 12, 0.30)' },
  compactBrand: { alignItems: 'center', marginBottom: 12 },
  panelCompact: { paddingHorizontal: 18, paddingVertical: 18 },
});
