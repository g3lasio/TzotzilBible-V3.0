import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  LayoutAnimation,
  Modal,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ProphecyArc, ProphecyEvent } from '../data/prophecy';
import ProphecyHorizontal from './ProphecyHorizontal';
import { openBibleReference } from '../utils/openBibleReference';

/**
 * ProphecyTimeline — línea de tiempo profética premium, familia visual
 * de la Cronología Viva (crema/dorado, encabezado amanecer, espina en
 * degradado). La espina se va llenando con un degradado cálido a medida
 * que el lector avanza (progreso de scroll real). Cada evento es una
 * tarjeta con imagen cinematográfica y año en grande; al tocarla se
 * despliega con el texto bíblico (RVR1960, tocable hacia el lector),
 * la explicación histórica breve y, cuando aplica, la nota de cálculo
 * profético y un sub-evento.
 */

const CREAM = '#fbf7ee';
const CARD = '#ffffff';
const INK = '#2e2415';
const INK_MUTED = '#8a6d3b';
const GOLD = '#b07d2b';
const GOLD_DEEP = '#7a4a16';

export interface ProphecyTimelineProps {
  navigation: any;
  eyebrow: string;
  title: string;
  subtitle: string;
  intro: string;
  principle: string;
  events: ProphecyEvent[];
  /** Arcos del mapa horizontal (cadenas inicio → fin y sus señales). */
  arcs: ProphecyArc[];
  spineColors: readonly [string, string, ...string[]];
  accent: string;
  closingNote: string;
}

const ProphecyTimeline: React.FC<ProphecyTimelineProps> = ({
  navigation,
  eyebrow,
  title,
  subtitle,
  intro,
  principle,
  events,
  arcs,
  spineColors,
  accent,
  closingNote,
}) => {
  const insets = useSafeAreaInsets();
  const [expandedId, setExpandedId] = useState<string | null>(events[0]?.id ?? null);
  const [mode, setMode] = useState<'vertical' | 'horizontal'>('vertical');
  const [detailEvent, setDetailEvent] = useState<ProphecyEvent | null>(null);
  const [scrollPct, setScrollPct] = useState(0);
  const contentH = useRef(0);
  const viewportH = useRef(0);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    contentH.current = contentSize.height;
    viewportH.current = layoutMeasurement.height;
    const max = Math.max(1, contentSize.height - layoutMeasurement.height);
    setScrollPct(Math.min(1, Math.max(0, contentOffset.y / max)));
  }, []);

  const toggle = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedId(expandedId === id ? null : id);
  };

  const openVerse = (reference: string, inModal: boolean) => {
    // Dentro del modal primero se cierra: la navegación ocurre debajo.
    if (inModal) setDetailEvent(null);
    openBibleReference(navigation, reference);
  };

  const renderVerses = (event: ProphecyEvent, inModal = false) => (
    <View style={styles.versesWrap}>
      {event.verses.map((v) => (
        <TouchableOpacity
          key={v.reference}
          style={styles.verseCard}
          onPress={() => openVerse(v.reference, inModal)}
          activeOpacity={0.75}
        >
          <View style={styles.verseHead}>
            <Ionicons name="book" size={13} color={GOLD} />
            <Text style={styles.verseRef}>{v.reference} · RVR1960</Text>
            <Ionicons name="chevron-forward" size={13} color={INK_MUTED} />
          </View>
          <Text style={styles.verseQuote}>«{v.quote}»</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  /**
   * Cuerpo completo de un evento (textos RVR1960, explicación,
   * sub-evento y nota de cálculo). Lo comparten la tarjeta expandida
   * del modo vertical y el modal que abre el mapa horizontal.
   */
  const renderEventDetail = (event: ProphecyEvent, inModal = false) => (
    <>
            {renderVerses(event)}
            <Text style={styles.explanation}>{event.explanation}</Text>

            {event.subEvent && (
              <View style={styles.subEvent}>
                <View style={styles.subEventHead}>
                  <MaterialCommunityIcons name="timeline-clock" size={16} color={GOLD_DEEP} />
                  <Text style={styles.subEventYear}>{event.subEvent.yearLabel}</Text>
                  <Text style={styles.subEventTitle} numberOfLines={2}>
                    {event.subEvent.title}
                  </Text>
                </View>
                {event.subEvent.verses.map((v) => (
                  <TouchableOpacity
                    key={v.reference}
                    style={styles.verseCard}
                    onPress={() => openVerse(v.reference, inModal)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.verseHead}>
                      <Ionicons name="book" size={13} color={GOLD} />
                      <Text style={styles.verseRef}>{v.reference} · RVR1960</Text>
                      <Ionicons name="chevron-forward" size={13} color={INK_MUTED} />
                    </View>
                    <Text style={styles.verseQuote}>«{v.quote}»</Text>
                  </TouchableOpacity>
                ))}
                <Text style={styles.explanation}>{event.subEvent.explanation}</Text>
              </View>
            )}

            {event.mathNote && (
              <View style={styles.mathChip}>
                <MaterialCommunityIcons name="calculator-variant" size={15} color="#fff" />
                <Text style={styles.mathText}>{event.mathNote}</Text>
              </View>
            )}
    </>
  );

  const renderEvent = (event: ProphecyEvent, index: number) => {
    const expanded = expandedId === event.id;
    const isLast = index === events.length - 1;
    return (
      <View key={event.id} style={styles.eventRow}>
        <View style={styles.rail}>
          <View
            style={[
              styles.node,
              { backgroundColor: spineColors[Math.min(index, spineColors.length - 1)] },
              isLast && styles.nodeLast,
            ]}
          >
            {isLast && <Ionicons name="flag" size={11} color="#fff" />}
          </View>
        </View>

        <View style={[styles.card, expanded && styles.cardExpanded]}>
          <TouchableOpacity onPress={() => toggle(event.id)} activeOpacity={0.85}>
            <View style={styles.imageWrap}>
              <Image source={event.image} style={styles.image} resizeMode="cover" />
              <LinearGradient
                colors={['transparent', 'rgba(24,14,2,0.82)']}
                style={styles.imageShade}
              />
              <View style={styles.yearBlock}>
                <Text style={styles.yearLabel}>{event.yearLabel}</Text>
                <Text style={styles.periodLabel}>{event.period}</Text>
              </View>
              <View style={styles.stepBadge}>
                <Text style={styles.stepBadgeText}>
                  {index + 1} / {events.length}
                </Text>
              </View>
            </View>
            <View style={styles.cardHead}>
              <Text style={styles.cardTitle}>{event.title}</Text>
              <Ionicons
                name={expanded ? 'chevron-up-circle' : 'chevron-down-circle'}
                size={24}
                color={accent}
              />
            </View>
          </TouchableOpacity>

          {expanded && (
            <View style={styles.cardBody}>{renderEventDetail(event)}</View>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#f7e3c0', '#eec27f', '#c97b4a']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + 10 }]}
      >
        <View style={styles.heroTopRow}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
            accessibilityLabel="Volver"
          >
            <Ionicons name="arrow-back" size={22} color={GOLD_DEEP} />
          </TouchableOpacity>
          <Text style={styles.heroEyebrow}>{eyebrow}</Text>
          <View style={styles.backSpacer} />
        </View>
        <Text style={styles.heroTitle}>{title}</Text>
        <Text style={styles.heroSubtitle}>{subtitle}</Text>
        <View style={styles.heroProgressTrack}>
          <View style={[styles.heroProgressFill, { width: `${Math.round(scrollPct * 100)}%` }]} />
        </View>
        <Text style={styles.heroProgressText}>
          Tu recorrido: {Math.round(scrollPct * 100)}%
        </Text>
        <View style={styles.modeToggle}>
          <TouchableOpacity
            style={[styles.modeBtn, mode === 'vertical' && styles.modeBtnActive]}
            onPress={() => { setMode('vertical'); setScrollPct(0); }}
            activeOpacity={0.8}
          >
            <Ionicons name="list" size={14} color={mode === 'vertical' ? '#fff' : GOLD_DEEP} />
            <Text style={[styles.modeBtnText, mode === 'vertical' && styles.modeBtnTextActive]}>
              Vertical
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, mode === 'horizontal' && styles.modeBtnActive]}
            onPress={() => { setMode('horizontal'); setScrollPct(0); }}
            activeOpacity={0.8}
          >
            <Ionicons
              name="swap-horizontal"
              size={15}
              color={mode === 'horizontal' ? '#fff' : GOLD_DEEP}
            />
            <Text style={[styles.modeBtnText, mode === 'horizontal' && styles.modeBtnTextActive]}>
              Horizontal · Mapa
            </Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {mode === 'vertical' ? (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 44 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.introCard}>
          <MaterialCommunityIcons name="book-open-page-variant" size={18} color={GOLD_DEEP} />
          <Text style={styles.introText}>{intro}</Text>
          <View style={styles.principleChip}>
            <Text style={styles.principleText}>{principle}</Text>
          </View>
        </View>

        <View style={styles.timelineWrap}>
          {/* Espina base + relleno según avance */}
          <View style={styles.spineBase} />
          <LinearGradient
            colors={[...spineColors]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={[styles.spineFill, { height: `${Math.max(2, scrollPct * 100)}%` }]}
          />
          {events.map(renderEvent)}
        </View>

        <View style={styles.closingCard}>
          <MaterialCommunityIcons name="church" size={20} color={GOLD_DEEP} />
          <Text style={styles.closingText}>{closingNote}</Text>
        </View>
      </ScrollView>
      ) : (
      <View style={styles.horizontalWrap}>
        <View style={styles.principleBar}>
          <MaterialCommunityIcons name="timeline-clock-outline" size={15} color={GOLD_DEEP} />
          <Text style={styles.principleBarText}>{principle}</Text>
        </View>
        <ProphecyHorizontal
          events={events}
          arcs={arcs}
          spineColors={spineColors}
          accent={accent}
          onSelect={(event) => setDetailEvent(event)}
          onProgress={setScrollPct}
        />
        <View style={[styles.closingCard, styles.closingCardHorizontal]}>
          <MaterialCommunityIcons name="church" size={18} color={GOLD_DEEP} />
          <Text style={styles.closingText}>{closingNote}</Text>
        </View>
      </View>
      )}

      {/* Evento completo desde el mapa horizontal */}
      <Modal
        visible={detailEvent !== null}
        animationType="slide"
        onRequestClose={() => setDetailEvent(null)}
      >
        <View style={styles.modalRoot}>
          <LinearGradient
            colors={['#f7e3c0', '#eec27f', '#c97b4a']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.modalHero, { paddingTop: insets.top + 10 }]}
          >
            <View style={styles.heroTopRow}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => setDetailEvent(null)}
                activeOpacity={0.7}
                accessibilityLabel="Cerrar y volver al mapa"
              >
                <Ionicons name="close" size={22} color={GOLD_DEEP} />
              </TouchableOpacity>
              <Text style={styles.heroEyebrow}>{eyebrow} · EVENTO COMPLETO</Text>
              <View style={styles.backSpacer} />
            </View>
          </LinearGradient>
          {detailEvent && (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={[styles.scrollContent, { paddingBottom: 44 + insets.bottom }]}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.modalCard}>
                <View style={styles.imageWrap}>
                  <Image source={detailEvent.image} style={styles.image} resizeMode="cover" />
                  <LinearGradient
                    colors={['transparent', 'rgba(24,14,2,0.82)']}
                    style={styles.imageShade}
                  />
                  <View style={styles.yearBlock}>
                    <Text style={styles.yearLabel}>{detailEvent.yearLabel}</Text>
                    <Text style={styles.periodLabel}>{detailEvent.period}</Text>
                  </View>
                </View>
                <View style={styles.cardHead}>
                  <Text style={styles.cardTitle}>{detailEvent.title}</Text>
                </View>
                <View style={styles.cardBody}>{renderEventDetail(detailEvent, true)}</View>
              </View>
              <TouchableOpacity
                style={styles.modalBackBtn}
                onPress={() => setDetailEvent(null)}
                activeOpacity={0.8}
              >
                <Ionicons name="map" size={16} color="#fff" />
                <Text style={styles.modalBackText}>Volver al mapa</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: CREAM },
  hero: { paddingHorizontal: 16, paddingBottom: 14 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.65)',
    alignItems: 'center', justifyContent: 'center',
  },
  backSpacer: { width: 36, height: 36 },
  heroEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.6, color: GOLD_DEEP },
  heroTitle: { fontSize: 27, fontWeight: '800', color: INK, marginTop: 8, fontFamily: 'serif' },
  heroSubtitle: { fontSize: 13, color: '#6d4c1e', marginTop: 3, lineHeight: 18 },
  heroProgressTrack: {
    height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.5)',
    marginTop: 12, overflow: 'hidden',
  },
  heroProgressFill: { height: 7, borderRadius: 4, backgroundColor: GOLD_DEEP },
  heroProgressText: { fontSize: 10.5, fontWeight: '700', color: GOLD_DEEP, marginTop: 5 },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: 14 },
  introCard: {
    marginHorizontal: 16, backgroundColor: CARD, borderRadius: 16,
    borderWidth: 1, borderColor: '#eee0c3', padding: 15, marginBottom: 18,
  },
  introText: { fontSize: 13.5, color: INK, lineHeight: 20, marginTop: 8 },
  principleChip: {
    marginTop: 11, backgroundColor: '#fdf3da', borderRadius: 10,
    borderWidth: 1, borderColor: '#e8d5a8', paddingHorizontal: 10, paddingVertical: 7,
  },
  principleText: { fontSize: 11.5, fontWeight: '700', color: GOLD_DEEP },
  timelineWrap: { marginHorizontal: 16, position: 'relative' },
  spineBase: {
    position: 'absolute', left: 14, top: 20, bottom: 20, width: 4,
    borderRadius: 3, backgroundColor: '#eadfc2',
  },
  spineFill: {
    position: 'absolute', left: 14, top: 20, width: 4, borderRadius: 3, opacity: 0.95,
  },
  eventRow: { flexDirection: 'row', marginBottom: 16 },
  rail: { width: 32, alignItems: 'center' },
  node: {
    width: 17, height: 17, borderRadius: 9, borderWidth: 3, borderColor: '#fff',
    marginTop: 26, zIndex: 1, alignItems: 'center', justifyContent: 'center',
  },
  nodeLast: { width: 22, height: 22, borderRadius: 11, marginTop: 23 },
  card: {
    flex: 1, backgroundColor: CARD, borderRadius: 18, overflow: 'hidden',
    borderWidth: 1, borderColor: '#eee0c3',
    shadowColor: '#7a4a16', shadowOpacity: 0.08, shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }, elevation: 2,
  },
  cardExpanded: { borderColor: '#e0aa4e', borderWidth: 1.5 },
  imageWrap: { height: 168, position: 'relative' },
  image: { width: '100%', height: '100%' },
  imageShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 104 },
  yearBlock: { position: 'absolute', left: 13, bottom: 10, right: 70 },
  yearLabel: {
    fontSize: 27, fontWeight: '800', color: '#fff', fontFamily: 'serif',
    textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  periodLabel: { fontSize: 11, fontWeight: '700', color: '#ffe9b0', marginTop: 1 },
  stepBadge: {
    position: 'absolute', top: 10, right: 10,
    backgroundColor: 'rgba(46,36,21,0.72)', borderRadius: 9,
    paddingHorizontal: 8, paddingVertical: 4,
  },
  stepBadgeText: { fontSize: 10.5, fontWeight: '800', color: '#ffe9b0' },
  cardHead: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 13, paddingVertical: 12,
  },
  cardTitle: { flex: 1, fontSize: 15.5, fontWeight: '800', color: INK, fontFamily: 'serif' },
  cardBody: { paddingHorizontal: 13, paddingBottom: 14 },
  versesWrap: { gap: 8, marginBottom: 10 },
  verseCard: {
    backgroundColor: '#fffdf4', borderWidth: 1, borderColor: '#f0e2ba',
    borderRadius: 12, paddingHorizontal: 11, paddingVertical: 9,
  },
  verseHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  verseRef: { flex: 1, fontSize: 11.5, fontWeight: '800', color: GOLD_DEEP },
  verseQuote: { fontSize: 13, color: INK, fontStyle: 'italic', lineHeight: 19, marginTop: 5 },
  explanation: { fontSize: 13.5, color: '#43331a', lineHeight: 20 },
  subEvent: {
    marginTop: 12, backgroundColor: '#fdf6e3', borderRadius: 14,
    borderWidth: 1, borderColor: '#e8d5a8', padding: 12, gap: 8,
  },
  subEventHead: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  subEventYear: { fontSize: 16, fontWeight: '800', color: GOLD_DEEP, fontFamily: 'serif' },
  subEventTitle: { flex: 1, fontSize: 13, fontWeight: '700', color: INK },
  mathChip: {
    flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12,
    backgroundColor: GOLD_DEEP, borderRadius: 11,
    paddingHorizontal: 11, paddingVertical: 8, alignSelf: 'flex-start',
  },
  mathText: { fontSize: 12, fontWeight: '800', color: '#fff' },
  closingCard: {
    marginHorizontal: 16, marginTop: 4, backgroundColor: '#fdf3da',
    borderRadius: 16, borderWidth: 1, borderColor: '#e8d5a8',
    padding: 15, alignItems: 'flex-start', gap: 7,
  },
  closingText: { fontSize: 13, color: INK, lineHeight: 19 },
  modeToggle: {
    flexDirection: 'row', gap: 8, marginTop: 10,
    backgroundColor: 'rgba(255,255,255,0.45)', borderRadius: 13, padding: 4,
  },
  modeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, borderRadius: 10, paddingVertical: 7,
  },
  modeBtnActive: { backgroundColor: GOLD_DEEP },
  modeBtnText: { fontSize: 12, fontWeight: '800', color: GOLD_DEEP },
  modeBtnTextActive: { color: '#fff' },
  horizontalWrap: { flex: 1 },
  principleBar: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    marginHorizontal: 16, marginTop: 12,
    backgroundColor: '#fdf3da', borderRadius: 11,
    borderWidth: 1, borderColor: '#e8d5a8',
    paddingHorizontal: 11, paddingVertical: 8,
  },
  principleBarText: { flex: 1, fontSize: 11.5, fontWeight: '700', color: GOLD_DEEP },
  closingCardHorizontal: { marginTop: 0, marginBottom: 14 },
  modalRoot: { flex: 1, backgroundColor: CREAM },
  modalHero: { paddingHorizontal: 16, paddingBottom: 12 },
  modalCard: {
    marginHorizontal: 16, backgroundColor: CARD, borderRadius: 18, overflow: 'hidden',
    borderWidth: 1.5, borderColor: '#e0aa4e',
    shadowColor: '#7a4a16', shadowOpacity: 0.1, shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }, elevation: 3,
  },
  modalBackBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    marginHorizontal: 16, marginTop: 14, backgroundColor: GOLD_DEEP,
    borderRadius: 13, paddingVertical: 12,
  },
  modalBackText: { fontSize: 13.5, fontWeight: '800', color: '#fff' },
});

export default ProphecyTimeline;
