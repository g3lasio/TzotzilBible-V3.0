/**
 * MayordomoScreen — la sección MAYORDOMO, devocional del empresario.
 *
 * Tarjeta completa a pantalla entera servida por el backend (con caché
 * del mes para trabajar sin internet). Días pasados navegables; los días
 * futuros están BLOQUEADOS. Acciones: «Leer el pasaje» abre el capítulo
 * exacto en el lector; «Compartir» y «Fondo» comparten la tarjeta como
 * IMAGEN renderizada a la resolución del teléfono (view-shot).
 * Abajo vive el mismo dock de la barra inferior (Opción A refinada).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, Modal, FlatList, Share, Alert, useWindowDimensions,
  ScrollView,
} from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import DevocionalService, {
  DevocionalCard, addDaysISO, DEVOCIONAL_FIRST_DATE,
} from '../services/DevocionalService';
import { MayordomoCardFull, mayordomoLongDate } from '../components/MayordomoCard';
import AppDockBar from '../components/AppDockBar';
import { openBibleReference } from '../utils/openBibleReference';
import { useTheme } from '../theme/ThemeContext';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Mayordomo'>;

const GOLD = '#d4af37';

export default function MayordomoScreen({ route, navigation }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [fecha, setFecha] = useState<string | null>(route.params?.fecha ?? null);
  const [card, setCard] = useState<DevocionalCard | null>(null);
  const [today, setToday] = useState('');
  const [streak, setStreak] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listOpen, setListOpen] = useState(false);
  const [monthCards, setMonthCards] = useState<DevocionalCard[]>([]);
  const [sharing, setSharing] = useState(false);
  const shotRef = useRef<View>(null);

  // Fecha inicial: la pedida por parámetro o la de hoy según el servidor.
  useEffect(() => {
    (async () => {
      if (!fecha) {
        const hoy = await DevocionalService.fetchHoy();
        setFecha(hoy?.fecha ?? (await DevocionalService.effectiveToday()));
      }
      setToday(await DevocionalService.effectiveToday());
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadFecha = useCallback(async (f: string) => {
    setLoading(true);
    const t = await DevocionalService.effectiveToday();
    setToday(t);
    const c = await DevocionalService.getCard(f);
    setCard(c);
    if (c && f <= t) {
      await DevocionalService.markRead(f);
    }
    setStreak(await DevocionalService.getStreak());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (fecha) loadFecha(fecha);
  }, [fecha, loadFecha]);

  const isFuture = !!fecha && !!today && fecha > today;
  const canPrev = !!fecha && fecha > DEVOCIONAL_FIRST_DATE;
  const canNext = !!fecha && !!today && fecha < today;

  const goDay = (delta: number) => {
    if (!fecha) return;
    const next = addDaysISO(fecha, delta);
    if (delta < 0 && !canPrev) return;
    if (delta > 0 && !canNext) return;
    setFecha(next);
  };

  const openList = async () => {
    if (!fecha) return;
    const cards = await DevocionalService.getMonthCards(fecha.slice(0, 7));
    setMonthCards(cards);
    setListOpen(true);
  };

  const handleReadPassage = async () => {
    if (!card) return;
    const ok = await openBibleReference(navigation, card.versiculo_referencia);
    if (!ok) {
      Alert.alert('Pasaje', 'No se pudo abrir el pasaje de esta tarjeta.');
    }
  };

  /** Captura la tarjeta como imagen y la comparte (Compartir / Fondo). */
  const handleShareImage = async (asWallpaper: boolean) => {
    if (!card || sharing) return;
    setSharing(true);
    try {
      const uri = await captureRef(shotRef, { format: 'png', quality: 1, result: 'tmpfile' });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: asWallpaper ? 'Guardar como fondo de pantalla' : 'Compartir devocional',
        });
      } else {
        throw new Error('sharing unavailable');
      }
    } catch {
      // Respaldo: compartir como texto si la captura no está disponible.
      try {
        await Share.share({
          message: `MAYORDOMO · ${card.semana_tema}\n\n«${card.versiculo_texto}»\n${card.versiculo_referencia}\n\n${card.leccion}\n\n— Tzotzil Bible`,
        });
      } catch { /* el usuario canceló */ }
    } finally {
      setSharing(false);
    }
  };

  const columnWidth = Math.min(width, 620);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Área de la tarjeta (esta vista es la que se captura como imagen).
          Es ScrollView: en pantallas bajas la tarjeta crece y desplaza —
          nunca se corta ni se monta sobre los controles.
          El paddingTop del contenido es el inset superior REAL del
          dispositivo: sin él, el medallón de la tarjeta (MayordomoCardFull,
          marginTop fijo de 26) quedaba centrado sobre la barra de estado /
          isla dinámica y se veía cortado. El padding vive en el contenedor
          del ScrollView, FUERA de la vista capturada (shotRef), así que la
          imagen compartida no gana una franja vacía. */}
      <ScrollView
        style={[styles.cardArea, { width: columnWidth }]}
        contentContainerStyle={[styles.cardScrollContent, { paddingTop: insets.top }]}
        showsVerticalScrollIndicator={false}
      >
        {loading && !card ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={GOLD} />
            <Text style={[styles.centerText, { color: colors.textMuted }]}>Cargando tu devocional…</Text>
          </View>
        ) : isFuture ? (
          <View style={styles.centerBox}>
            <MaterialCommunityIcons name="lock-clock" size={54} color={GOLD} />
            <Text style={[styles.lockTitle, { color: colors.text }]}>Este día aún no llega</Text>
            <Text style={[styles.centerText, { color: colors.textMuted }]}>
              El devocional se abre día a día. Vuelve el {fecha ? mayordomoLongDate(fecha).toLowerCase() : ''}.
            </Text>
            <TouchableOpacity style={styles.goldButton} onPress={() => today && setFecha(today)}>
              <Text style={styles.goldButtonText}>Ir al devocional de hoy</Text>
            </TouchableOpacity>
          </View>
        ) : card ? (
          <View ref={shotRef} collapsable={false} style={styles.shotWrap}>
            <MayordomoCardFull card={card} streak={streak} />
          </View>
        ) : (
          <View style={styles.centerBox}>
            <MaterialCommunityIcons name="wifi-off" size={48} color={GOLD} />
            <Text style={[styles.lockTitle, { color: colors.text }]}>Sin tarjeta disponible</Text>
            <Text style={[styles.centerText, { color: colors.textMuted }]}>
              No hay conexión y este día no está en la caché. Conéctate una vez para precargar el mes.
            </Text>
            <TouchableOpacity style={styles.goldButton} onPress={() => fecha && loadFecha(fecha)}>
              <Text style={styles.goldButtonText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Controles sobre la tarjeta (hermanos del ScrollView: no desplazan) */}
      <View style={[styles.topBar, { top: insets.top + 6 }]}>
          <TouchableOpacity
            style={styles.circleButton}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Volver"
          >
            <MaterialCommunityIcons name="arrow-left" size={22} color="#f0d896" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.circleButton}
            onPress={openList}
            accessibilityLabel="Ver los días del mes"
          >
            <MaterialCommunityIcons name="calendar-month" size={22} color="#f0d896" />
          </TouchableOpacity>
      </View>

      {/* Navegación entre días */}
      {!!fecha && !isFuture && (
        <View style={[styles.dayNav, { width: columnWidth }]}>
          <TouchableOpacity
            style={[styles.dayNavButton, !canPrev && styles.dayNavDisabled]}
            onPress={() => goDay(-1)}
            disabled={!canPrev}
            accessibilityLabel="Día anterior"
          >
            <MaterialCommunityIcons name="chevron-left" size={22} color={canPrev ? GOLD : colors.textMuted} />
            <Text style={[styles.dayNavText, { color: canPrev ? colors.text : colors.textMuted }]}>Anterior</Text>
          </TouchableOpacity>
          <Text style={[styles.dayNavDate, { color: colors.textMuted }]}>
            {mayordomoLongDate(fecha)}
          </Text>
          <TouchableOpacity
            style={[styles.dayNavButton, !canNext && styles.dayNavDisabled]}
            onPress={() => goDay(1)}
            disabled={!canNext}
            accessibilityLabel="Día siguiente"
          >
            <Text style={[styles.dayNavText, { color: canNext ? colors.text : colors.textMuted }]}>Siguiente</Text>
            {canNext
              ? <MaterialCommunityIcons name="chevron-right" size={22} color={GOLD} />
              : <MaterialCommunityIcons name="lock" size={17} color={colors.textMuted} />}
          </TouchableOpacity>
        </View>
      )}

      {/* Acciones */}
      {card && !isFuture && (
        <View style={[styles.actions, { width: columnWidth }]}>
          <TouchableOpacity style={[styles.actionPrimary]} onPress={handleReadPassage} activeOpacity={0.85}>
            <Text style={styles.actionPrimaryText}>Leer el pasaje</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionGhost, { borderColor: 'rgba(212,175,55,0.7)' }]}
            onPress={() => handleShareImage(false)}
            activeOpacity={0.85}
          >
            <Text style={styles.actionGhostText}>{sharing ? 'Preparando…' : 'Compartir'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionGhost, { borderColor: 'rgba(212,175,55,0.7)' }]}
            onPress={() => handleShareImage(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.actionGhostText}>Fondo</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* El mismo dock de la barra inferior */}
      <AppDockBar
        activeRoute={null}
        onNavigate={(routeName) => navigation.navigate('MainTabs', { screen: routeName } as any)}
      />

      {/* Lista de días del mes */}
      <Modal visible={listOpen} transparent animationType="fade" onRequestClose={() => setListOpen(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setListOpen(false)}>
          <View style={[styles.modalBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Días del mes</Text>
            <FlatList
              data={monthCards}
              keyExtractor={(item) => item.fecha}
              style={styles.modalList}
              renderItem={({ item }) => {
                const locked = !!today && item.fecha > today;
                const selected = item.fecha === fecha;
                return (
                  <TouchableOpacity
                    style={[
                      styles.dayRow,
                      { borderBottomColor: colors.border },
                      selected && { backgroundColor: colors.accentSoft },
                    ]}
                    disabled={locked}
                    onPress={() => { setListOpen(false); setFecha(item.fecha); }}
                  >
                    <Text style={[styles.dayRowNum, { color: locked ? colors.textMuted : GOLD }]}>
                      {item.dia}
                    </Text>
                    <View style={styles.dayRowTexts}>
                      <Text style={[styles.dayRowTheme, { color: locked ? colors.textMuted : colors.text }]}>
                        {item.semana_tema}
                      </Text>
                      <Text style={[styles.dayRowRef, { color: colors.textMuted }]}>
                        {item.versiculo_referencia}
                      </Text>
                    </View>
                    {locked
                      ? <MaterialCommunityIcons name="lock" size={18} color={colors.textMuted} />
                      : <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center' },
  cardArea: { flex: 1, alignSelf: 'center' },
  cardScrollContent: { flexGrow: 1 },
  shotWrap: { flex: 1 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 34, gap: 10 },
  centerText: { fontSize: 14.5, textAlign: 'center', lineHeight: 21 },
  lockTitle: { fontSize: 19, fontWeight: '700', textAlign: 'center' },
  goldButton: {
    marginTop: 12, backgroundColor: GOLD, borderRadius: 11,
    paddingHorizontal: 20, paddingVertical: 12,
  },
  goldButtonText: { color: '#151310', fontWeight: '700', fontSize: 14.5 },
  topBar: {
    position: 'absolute', left: 14, right: 14,
    flexDirection: 'row', justifyContent: 'space-between',
  },
  circleButton: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: 'rgba(8, 12, 18, 0.72)',
    borderWidth: 1, borderColor: 'rgba(212,175,55,0.55)',
    alignItems: 'center', justifyContent: 'center',
  },
  dayNav: {
    alignSelf: 'center', flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 10,
  },
  dayNavButton: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 6, paddingHorizontal: 4 },
  dayNavDisabled: { opacity: 0.65 },
  dayNavText: { fontSize: 13.5, fontWeight: '600' },
  dayNavDate: { fontSize: 12.5, textTransform: 'capitalize' },
  actions: {
    alignSelf: 'center', flexDirection: 'row', gap: 9,
    paddingHorizontal: 14, paddingTop: 8, paddingBottom: 4,
  },
  actionPrimary: {
    flex: 1.25, backgroundColor: GOLD, borderRadius: 11,
    alignItems: 'center', paddingVertical: 12,
  },
  actionPrimaryText: { color: '#151310', fontWeight: '700', fontSize: 14 },
  actionGhost: {
    flex: 1, borderWidth: 1, borderRadius: 11,
    alignItems: 'center', paddingVertical: 12, backgroundColor: 'rgba(8,12,18,0.06)',
  },
  actionGhostText: { color: GOLD, fontWeight: '600', fontSize: 14 },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center', alignItems: 'center', padding: 22,
  },
  modalBox: {
    width: '100%', maxWidth: 420, maxHeight: '78%',
    borderRadius: 18, borderWidth: 1, padding: 18,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', marginBottom: 8 },
  modalList: { flexGrow: 0 },
  dayRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 11, paddingHorizontal: 6, borderBottomWidth: 1,
  },
  dayRowNum: { fontSize: 19, fontWeight: '800', width: 30, textAlign: 'center' },
  dayRowTexts: { flex: 1 },
  dayRowTheme: { fontSize: 13.5, fontWeight: '700', letterSpacing: 0.6 },
  dayRowRef: { fontSize: 12, marginTop: 1 },
});
