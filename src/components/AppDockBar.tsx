/**
 * AppDockBar — la nueva barra inferior (Opción A refinada, aprobada).
 *
 * Dock flotante con esquinas doradas; orden Inicio · Leer · NEVIN ·
 * Buscar · Ajustes. Nevin va al centro en un medallón reducido (~54px)
 * elevado, con anillo holográfico (dorado → celeste → violeta → dorado,
 * dibujado como arcos SVG porque RN no trae gradiente cónico) y un
 * reflejo de cristal. En tablet el dock se centra con ancho máximo.
 *
 * Variantes por tema (unificación): oscuro = cristal azul MARINO;
 * claro/sepia = cristal claro con texto oscuro; iconos inactivos en
 * gris azulado (oscuro) / gris cálido (claro); el activo y NEVIN van en
 * el verde del tema (colors.accent). El dorado vive solo en las
 * esquinas del dock y en el anillo holográfico del medallón.
 *
 * Se usa en el TabNavigator y también dentro de la pantalla MAYORDOMO,
 * para que la barra se vea igual en Inicio y en el devocional.
 */
import React, { useMemo } from 'react';
import { View, StyleSheet, TouchableOpacity, Image, useWindowDimensions } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';

export interface DockTab {
  route: string;
  label: string;
  icon: string;
}

export const DOCK_TABS: DockTab[] = [
  { route: 'HomeTab', label: 'INICIO', icon: 'home' },
  { route: 'BibleTab', label: 'LEER', icon: 'book-open-page-variant' },
  { route: 'NevinTab', label: 'NEVIN', icon: 'creation' },
  { route: 'SearchTab', label: 'BUSCAR', icon: 'magnify' },
  { route: 'SettingsTab', label: 'AJUSTES', icon: 'cog' },
];

const GOLD = '#d4af37';

// Paleta del anillo holográfico, en orden de giro.
const HOLO = ['#d4af37', '#ffe9a8', '#9ff5d2', '#8fd8ff', '#e6b8ff', '#ffe9a8', '#d4af37'];

function holoColor(t: number): string {
  const stops = HOLO.length - 1;
  const pos = Math.min(stops - 0.0001, Math.max(0, t) * stops);
  const i = Math.floor(pos);
  const f = pos - i;
  const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const a = hex(HOLO[i]);
  const b = hex(HOLO[i + 1]);
  const c = a.map((v, k) => Math.round(v + (b[k] - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function arcPath(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const p0 = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)];
  const p1 = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)];
  return `M ${p0[0].toFixed(2)} ${p0[1].toFixed(2)} A ${r} ${r} 0 0 1 ${p1[0].toFixed(2)} ${p1[1].toFixed(2)}`;
}

/** Anillo holográfico del medallón: 36 arcos con el color interpolado. */
export function HoloRing({ size = 60 }: { size?: number }) {
  const segments = useMemo(() => {
    const arr: { d: string; color: string }[] = [];
    const N = 36;
    const c = size / 2;
    const r = size / 2 - 2;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2 - Math.PI / 2;
      const a1 = ((i + 1.6) / N) * Math.PI * 2 - Math.PI / 2;
      arr.push({ d: arcPath(c, c, r, a0, a1), color: holoColor(i / N) });
    }
    return arr;
  }, [size]);
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      {segments.map((s, i) => (
        <Path key={i} d={s.d} stroke={s.color} strokeWidth={2.6} strokeLinecap="round" fill="none" />
      ))}
    </Svg>
  );
}

/** Medallón central de Nevin: círculo oscuro, anillo holográfico, reflejo de cristal. */
export function NevinMedallion({ size = 54 }: { size?: number }) {
  return (
    <View style={{ width: size + 6, height: size + 6, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size, height: size, borderRadius: size / 2,
          backgroundColor: '#10141f', overflow: 'hidden',
          alignItems: 'center', justifyContent: 'center',
        }}
      >
        <Image
          source={require('../../assets/nevin-icon.png')}
          style={{ width: size * 0.72, height: size * 0.72, borderRadius: size * 0.36 }}
          resizeMode="cover"
        />
        {/* Reflejo de cristal */}
        <View
          style={{
            position: 'absolute', top: size * 0.08, left: size * 0.16,
            width: size * 0.42, height: size * 0.2, borderRadius: size * 0.21,
            backgroundColor: 'rgba(255,255,255,0.20)', transform: [{ rotate: '-18deg' }],
          }}
        />
      </View>
      <HoloRing size={size + 6} />
    </View>
  );
}

function DockCorners({ color }: { color: string }) {
  const base = { position: 'absolute' as const, width: 18, height: 18, borderColor: color };
  return (
    <>
      <View style={[base, { top: -1.5, left: -1.5, borderTopWidth: 2.2, borderLeftWidth: 2.2, borderTopLeftRadius: 22 }]} />
      <View style={[base, { top: -1.5, right: -1.5, borderTopWidth: 2.2, borderRightWidth: 2.2, borderTopRightRadius: 22 }]} />
      <View style={[base, { bottom: -1.5, left: -1.5, borderBottomWidth: 2.2, borderLeftWidth: 2.2, borderBottomLeftRadius: 22 }]} />
      <View style={[base, { bottom: -1.5, right: -1.5, borderBottomWidth: 2.2, borderRightWidth: 2.2, borderBottomRightRadius: 22 }]} />
    </>
  );
}

interface Props {
  activeRoute: string | null;
  onNavigate: (route: string) => void;
}

/**
 * El dock en sí. El contenedor exterior es transparente: el «flotado» se
 * lee contra el fondo de la pantalla, con margen inferior del área segura.
 */
export default function AppDockBar({ activeRoute, onNavigate }: Props) {
  const insets = useSafeAreaInsets();
  const { themeName, colors } = useTheme();
  const { width } = useWindowDimensions();
  const dark = themeName === 'oscuro';

  // Cristal azul marino en oscuro (nada de carbón); cristal del tema en claro/sepia.
  const dockBg = dark ? 'rgba(10, 18, 34, 0.96)' : themeName === 'sepia' ? 'rgba(251, 243, 223, 0.96)' : 'rgba(255, 253, 248, 0.96)';
  const dockBorder = dark ? 'rgba(0, 243, 255, 0.20)' : colors.border;
  const inactive = dark ? '#7e8db0' : colors.textMuted;
  const active = colors.accent;
  const corner = dark ? GOLD : '#b8912f';
  const dockWidth = Math.min(width - 28, 620);

  return (
    <View
      style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 10) }]}
      pointerEvents="box-none"
    >
      <View
        style={[
          styles.dock,
          {
            width: dockWidth,
            backgroundColor: dockBg,
            borderColor: dockBorder,
            shadowColor: '#000',
          },
        ]}
      >
        <DockCorners color={corner} />
        {DOCK_TABS.map((tab) => {
          const isActive = tab.route === activeRoute;
          if (tab.route === 'NevinTab') {
            return (
              <TouchableOpacity
                key={tab.route}
                style={styles.centerTab}
                onPress={() => onNavigate(tab.route)}
                accessibilityRole="button"
                accessibilityLabel="Nevin"
              >
                <View style={styles.medallionLift}>
                  <NevinMedallion size={54} />
                </View>
                <Text style={[styles.centerLabel, { color: active }]}>NEVIN</Text>
              </TouchableOpacity>
            );
          }
          return (
            <TouchableOpacity
              key={tab.route}
              style={styles.tab}
              onPress={() => onNavigate(tab.route)}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
            >
              <MaterialCommunityIcons
                name={tab.icon as any}
                size={23}
                color={isActive ? active : inactive}
              />
              <Text style={[styles.tabLabel, { color: isActive ? active : inactive }, isActive && styles.tabLabelActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    alignItems: 'center',
    paddingTop: 8,
    backgroundColor: 'transparent',
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 10,
    paddingTop: 9,
    paddingBottom: 8,
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 56,
    minHeight: 46,
    paddingHorizontal: 6,
  },
  tabLabel: { fontSize: 9.5, fontWeight: '600', letterSpacing: 0.8, marginTop: 3 },
  tabLabelActive: { fontWeight: '800' },
  centerTab: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    minWidth: 64,
    minHeight: 46,
  },
  medallionLift: { marginTop: -30, marginBottom: 1 },
  centerLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
});
