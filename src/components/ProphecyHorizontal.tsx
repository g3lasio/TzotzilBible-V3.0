import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Animated,
  NativeSyntheticEvent,
  NativeScrollEvent,
  useWindowDimensions,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ProphecyArc, ProphecyEvent } from '../data/prophecy';

/**
 * ProphecyHorizontal — «Mapa completo» de la línea profética.
 *
 * Modo horizontal complementario de ProphecyTimeline (el vertical
 * sigue siendo el principal): una franja que se recorre de lado,
 * pensada para el teléfono en horizontal. Cada evento es un nodo en
 * miniatura — imagen, fecha en grande, título corto y su referencia
 * bíblica clave, SIN texto explicativo — unidos por la flecha del
 * tiempo, que se va llenando con el degradado de la línea a medida
 * que el lector avanza. Sobre la flecha, los arcos dibujan las
 * cadenas (inicio → fin) y marcan sus señales (p. ej. la mitad de la
 * semana 70). Tocar un nodo abre el evento completo (lo presenta la
 * pantalla madre en un modal); al cerrar, la franja conserva su
 * posición de scroll.
 */

const CREAM = '#fbf7ee';
const CARD = '#ffffff';
const INK = '#2e2415';
const INK_MUTED = '#8a6d3b';
const GOLD = '#b07d2b';
const GOLD_DEEP = '#7a4a16';

const NODE_W = 172;
const PAD = 30;
const ARC_ROW_H = 40;
const SIGNAL_H = 22;

export interface ProphecyHorizontalProps {
  events: ProphecyEvent[];
  arcs: ProphecyArc[];
  spineColors: readonly [string, string, ...string[]];
  accent: string;
  onSelect: (event: ProphecyEvent) => void;
  onProgress?: (pct: number) => void;
}

/** Nodo miniatura con entrada animada escalonada. */
const MiniNode: React.FC<{
  event: ProphecyEvent;
  index: number;
  total: number;
  color: string;
  active: boolean;
  onPress: () => void;
}> = ({ event, index, total, color, active, onPress }) => {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const t = Animated.timing(anim, {
      toValue: 1,
      duration: 420,
      delay: 90 * index,
      useNativeDriver: true,
    });
    t.start();
    return () => t.stop();
  }, [anim, index]);

  const keyRef = event.verses[0]?.reference ?? '';
  return (
    <Animated.View
      style={{
        width: NODE_W,
        opacity: anim,
        transform: [
          { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
        ],
      }}
    >
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.85}
        style={[styles.nodeCard, active && styles.nodeCardActive]}
        accessibilityLabel={`${event.yearLabel} — ${event.title}. Toca para ver el evento completo`}
      >
        <View style={styles.thumbWrap}>
          <Image source={event.image} style={styles.thumb} resizeMode="cover" />
          <LinearGradient
            colors={['transparent', 'rgba(24,14,2,0.55)']}
            style={styles.thumbShade}
          />
          <View style={[styles.stepDot, { backgroundColor: color }]}>
            <Text style={styles.stepDotText}>{index + 1}</Text>
          </View>
        </View>
        <Text style={[styles.nodeYear, active && { color: GOLD_DEEP }]} numberOfLines={1}>
          {event.yearLabel}
        </Text>
        <Text style={styles.nodeTitle} numberOfLines={2}>
          {event.title}
        </Text>
        {!!keyRef && (
          <View style={styles.refChip}>
            <Ionicons name="book" size={10} color={GOLD_DEEP} />
            <Text style={styles.refChipText}>{keyRef}</Text>
          </View>
        )}
        <Text style={styles.nodeStep}>
          {index + 1} de {total} · toca para abrir
        </Text>
      </TouchableOpacity>
      {/* Punto sobre la flecha */}
      <View style={[styles.arrowDot, { backgroundColor: color }, active && styles.arrowDotActive]} />
    </Animated.View>
  );
};

const ProphecyHorizontal: React.FC<ProphecyHorizontalProps> = ({
  events,
  arcs,
  spineColors,
  accent,
  onSelect,
  onProgress,
}) => {
  const { width: winW } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const [progress, setProgress] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const viewportW = useRef(winW);

  const contentW = PAD * 2 + events.length * NODE_W;
  const centerOf = (i: number) => PAD + i * NODE_W + NODE_W / 2;
  const arcBandH = arcs.length * ARC_ROW_H + SIGNAL_H + 8;

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      viewportW.current = layoutMeasurement.width;
      const max = Math.max(1, contentSize.width - layoutMeasurement.width);
      const pct = Math.min(1, Math.max(0, contentOffset.x / max));
      setProgress(pct);
      onProgress?.(pct);
      // Nodo más cercano al centro de la pantalla: recibe el énfasis.
      const center = contentOffset.x + layoutMeasurement.width / 2;
      let best = 0;
      let bestDist = Infinity;
      for (let i = 0; i < events.length; i++) {
        const d = Math.abs(centerOf(i) - center);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      setActiveIndex(best);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [events.length, onProgress]
  );

  const fillW = Math.max(24, progress * contentW);

  return (
    <View style={styles.root}>
      <View style={styles.hintRow}>
        <MaterialCommunityIcons name="phone-rotate-landscape" size={16} color={GOLD_DEEP} />
        <Text style={styles.hintText}>
          Mapa completo · desliza de lado — gira el teléfono para verlo en horizontal
        </Text>
        <MaterialCommunityIcons name="arrow-right-bold" size={15} color={GOLD} />
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ width: contentW }}
        style={styles.strip}
      >
        <View style={{ width: contentW, height: arcBandH + 244 }}>
          {/* ── Arcos de la cadena (inicio → fin, con señal) ── */}
          {arcs.map((arc, ai) => {
            const left = centerOf(arc.fromIndex);
            const width = centerOf(arc.toIndex) - left;
            const top = ai * ARC_ROW_H;
            return (
              <View key={arc.label} style={[styles.arcWrap, { left, width, top }]}>
                <View
                  style={[
                    styles.arcBracket,
                    {
                      borderColor: arc.color,
                      height: ARC_ROW_H - 12,
                    },
                  ]}
                />
                <View style={styles.arcLabelWrap}>
                  <Text style={[styles.arcLabel, { color: arc.color }]} numberOfLines={1}>
                    {arc.label}
                  </Text>
                  {!!arc.detail && (
                    <Text style={styles.arcDetail} numberOfLines={1}>
                      {arc.detail}
                    </Text>
                  )}
                </View>
                {arc.signalIndex != null && (
                  <View
                    style={[
                      styles.signalWrap,
                      { left: centerOf(arc.signalIndex) - left - 1 },
                    ]}
                  >
                    <View style={[styles.signalTick, { backgroundColor: arc.color }]} />
                    <View style={[styles.signalChip, { borderColor: arc.color }]}>
                      <MaterialCommunityIcons name="cross" size={10} color={arc.color} />
                      <Text style={[styles.signalText, { color: arc.color }]} numberOfLines={1}>
                        {arc.signalLabel}
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            );
          })}

          {/* ── Nodos miniatura ── */}
          <View style={[styles.nodesRow, { top: arcBandH }]}>
            {events.map((event, i) => (
              <MiniNode
                key={event.id}
                event={event}
                index={i}
                total={events.length}
                color={spineColors[Math.min(i, spineColors.length - 1)]}
                active={i === activeIndex}
                onPress={() => onSelect(event)}
              />
            ))}
          </View>

          {/* ── Flecha del tiempo: base, relleno según avance y punta ── */}
          <View style={[styles.arrowBase, { top: arcBandH + 217 }]} />
          <LinearGradient
            colors={[...spineColors]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.arrowFill, { top: arcBandH + 217, width: fillW }]}
          />
          <View
            style={[
              styles.arrowHead,
              { top: arcBandH + 217, left: Math.min(fillW - 2, contentW - 16) },
            ]}
          >
            <Ionicons name="caret-forward" size={22} color={accent} />
          </View>
          <Text style={[styles.arrowStartLabel, { top: arcBandH + 229 }]}>
            {events[0]?.yearLabel}
          </Text>
          <Text
            style={[
              styles.arrowEndLabel,
              { top: arcBandH + 229, left: contentW - PAD - 110 },
            ]}
          >
            {events[events.length - 1]?.yearLabel}
          </Text>
        </View>
      </ScrollView>

      <View style={styles.progressRow}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: accent }]} />
        </View>
        <Text style={styles.progressText}>
          {activeIndex + 1} / {events.length} · {events[activeIndex]?.yearLabel}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CREAM, paddingTop: 10 },
  hintRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginHorizontal: 16, marginBottom: 4,
  },
  hintText: { flex: 1, fontSize: 11.5, fontWeight: '700', color: GOLD_DEEP },
  strip: { flex: 1 },
  nodesRow: {
    position: 'absolute', left: PAD, right: PAD, flexDirection: 'row',
  },
  nodeCard: {
    height: 206,
    marginHorizontal: 6, backgroundColor: CARD, borderRadius: 16,
    borderWidth: 1, borderColor: '#eee0c3', padding: 8, paddingBottom: 10,
    shadowColor: '#7a4a16', shadowOpacity: 0.07, shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  nodeCardActive: {
    borderColor: '#e0aa4e', borderWidth: 1.5,
    transform: [{ scale: 1.045 }],
    shadowOpacity: 0.16, shadowRadius: 10, elevation: 4,
  },
  thumbWrap: { height: 82, borderRadius: 11, overflow: 'hidden', position: 'relative' },
  thumb: { width: '100%', height: '100%' },
  thumbShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 44 },
  stepDot: {
    position: 'absolute', top: 6, left: 6, width: 20, height: 20, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#fff',
  },
  stepDotText: { fontSize: 10, fontWeight: '800', color: '#fff' },
  nodeYear: {
    fontSize: 19, fontWeight: '800', color: INK, fontFamily: 'serif', marginTop: 8,
  },
  nodeTitle: { fontSize: 12, fontWeight: '700', color: INK, lineHeight: 15, marginTop: 2, minHeight: 30 },
  refChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
    backgroundColor: '#fdf3da', borderWidth: 1, borderColor: '#e8d5a8',
    borderRadius: 8, paddingHorizontal: 6, paddingVertical: 3, marginTop: 6,
  },
  refChipText: { fontSize: 10.5, fontWeight: '800', color: GOLD_DEEP },
  nodeStep: { fontSize: 9.5, color: INK_MUTED, marginTop: 6, fontWeight: '600' },
  arrowDot: {
    position: 'absolute', top: 213, left: NODE_W / 2 - 8,
    width: 13, height: 13, borderRadius: 7, borderWidth: 2.5, borderColor: '#fff',
    zIndex: 2,
  },
  arrowDotActive: { width: 17, height: 17, borderRadius: 9, left: NODE_W / 2 - 10, top: 211 },
  arcWrap: { position: 'absolute', height: ARC_ROW_H },
  arcBracket: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    borderTopWidth: 2.5, borderLeftWidth: 2.5, borderRightWidth: 2.5,
    borderTopLeftRadius: 18, borderTopRightRadius: 18,
  },
  arcLabelWrap: {
    position: 'absolute', top: -4, left: 0, right: 0, alignItems: 'center',
  },
  arcLabel: {
    fontSize: 12.5, fontWeight: '800', backgroundColor: CREAM, paddingHorizontal: 8,
  },
  arcDetail: { fontSize: 10, fontWeight: '700', color: INK_MUTED, backgroundColor: CREAM, paddingHorizontal: 6 },
  signalWrap: { position: 'absolute', bottom: -SIGNAL_H - 6, alignItems: 'center', width: 2 },
  signalTick: { width: 2.5, height: 9 },
  signalChip: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: '#fffdf4', borderWidth: 1, borderRadius: 8,
    paddingHorizontal: 6, paddingVertical: 2.5,
    width: 190, justifyContent: 'center',
  },
  signalText: { fontSize: 9.5, fontWeight: '800' },
  arrowBase: {
    position: 'absolute', left: 8, right: 8, height: 5, borderRadius: 3,
    backgroundColor: '#eadfc2',
  },
  arrowFill: { position: 'absolute', left: 8, height: 5, borderRadius: 3 },
  arrowHead: { position: 'absolute', marginTop: -8.5 },
  arrowStartLabel: {
    position: 'absolute', left: PAD, fontSize: 10, fontWeight: '800', color: INK_MUTED,
  },
  arrowEndLabel: {
    position: 'absolute', width: 110, textAlign: 'right',
    fontSize: 10, fontWeight: '800', color: INK_MUTED,
  },
  progressRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginHorizontal: 16, paddingVertical: 10,
  },
  progressTrack: {
    flex: 1, height: 6, borderRadius: 3, backgroundColor: '#eadfc2', overflow: 'hidden',
  },
  progressFill: { height: 6, borderRadius: 3 },
  progressText: { fontSize: 11, fontWeight: '800', color: GOLD_DEEP },
});

export default ProphecyHorizontal;
