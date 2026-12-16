import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Share,
  Image,
  ImageSourcePropType,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import TimelineService from '../services/TimelineService';
import { TimelineEvent } from '../types/timeline';
import { BibleService } from '../services/BibleService';
import { userDataService, LastPosition } from '../services/UserDataService';
import DevocionalService from '../services/DevocionalService';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openBibleReference, formatTimelineShareText } from '../utils/openBibleReference';

interface TimelineScreenProps {
  navigation: any;
}

/**
 * Cronología Viva (7.1.4) — rediseño aprobado por el dueño (mockup
 * «Diseño A con vida», 15-dic-2026). Familia visual MAYORDOMO: crema y
 * dorado. Cinco macro-eras sobre una espina vertical en degradado
 * (oro → naranja → café → verde → azul); los 223 eventos reales de
 * TimelineService se agrupan bajo su macro-era. La era de la posición
 * actual de lectura se destaca con sello «ESTÁS AQUÍ», momentos clave
 * tocables (referencias verificadas contra los datos incluidos) y
 * «Continuar leyendo». El avance por era sale del historial real de
 * capítulos leídos; sin historial, las barras simplemente van en 0 —
 * nunca se inventan datos.
 */

const CREAM = '#fbf7ee';
const CREAM_CARD = '#ffffff';
const INK = '#2e2415';
const INK_MUTED = '#8a6d3b';
const GOLD = '#b07d2b';
const GOLD_DEEP = '#7a4a16';

interface MacroMoment {
  label: string;
  reference: string;
  /** Fotografía cinematográfica del momento (assets/timeline/). */
  image: ImageSourcePropType;
}

interface MacroEra {
  id: string;
  name: string;
  icon: string; // MaterialCommunityIcons
  color: string;
  dates: string;
  booksLabel: string;
  testament: 'OT' | 'NT';
  bookNumbers: number[];
  sourceEras: string[];
  /** Banner cinematográfico de la era (assets/timeline/). */
  image: ImageSourcePropType;
  moments: MacroMoment[];
}

const MACRO_ERAS: MacroEra[] = [
  {
    id: 'patriarcas',
    image: require('../../assets/timeline/era-patriarcas.jpg'),
    name: 'Creación y Patriarcas',
    icon: 'weather-sunset-up',
    color: '#d9a441',
    dates: '4004 – 1800 a.C.',
    booksLabel: 'Génesis · Job',
    testament: 'OT',
    bookNumbers: [1, 18],
    sourceEras: ['Prehistoria Bíblica', 'Era Antediluviana', 'Era Postdiluviana', 'Era Patriarcal'],
    moments: [
      { label: 'La Creación',
        image: require('../../assets/timeline/creacion.jpg'), reference: 'Génesis 1' },
      { label: 'El Diluvio',
        image: require('../../assets/timeline/diluvio.jpg'), reference: 'Génesis 7' },
      { label: 'El pacto con Abraham',
        image: require('../../assets/timeline/pacto-abraham.jpg'), reference: 'Génesis 15' },
      { label: 'José en Egipto',
        image: require('../../assets/timeline/jose-egipto.jpg'), reference: 'Génesis 41' },
    ],
  },
  {
    id: 'exodo',
    image: require('../../assets/timeline/era-exodo.jpg'),
    name: 'El Éxodo y la Ley',
    icon: 'fire',
    color: '#c97b4a',
    dates: '1526 – 1400 a.C.',
    booksLabel: 'Éxodo – Josué',
    testament: 'OT',
    bookNumbers: [2, 3, 4, 5, 6],
    sourceEras: ['Esclavitud en Egipto', 'Preparación de Moisés', 'Preparación del Éxodo', 'El Éxodo', 'Peregrinación', 'Conquista'],
    moments: [
      { label: 'Las plagas',
        image: require('../../assets/timeline/plagas.jpg'), reference: 'Éxodo 12' },
      { label: 'El Mar Rojo',
        image: require('../../assets/timeline/mar-rojo.jpg'), reference: 'Éxodo 14' },
      { label: 'Los Diez Mandamientos',
        image: require('../../assets/timeline/diez-mandamientos.jpg'), reference: 'Éxodo 20' },
      { label: 'La tierra prometida',
        image: require('../../assets/timeline/tierra-prometida.jpg'), reference: 'Josué 1' },
    ],
  },
  {
    id: 'reyes',
    image: require('../../assets/timeline/era-reyes.jpg'),
    name: 'Reyes y Profetas',
    icon: 'crown',
    color: '#8a5a2b',
    dates: '1400 – 586 a.C.',
    booksLabel: 'Jueces – Ezequiel · Oseas – Sofonías',
    testament: 'OT',
    bookNumbers: [7, 8, 9, 10, 11, 12, 13, 14, 19, 20, 21, 22, 23, 24, 25, 26, 28, 29, 30, 31, 32, 33, 34, 35, 36],
    sourceEras: ['Jueces', 'Transición', 'Reino Unido', 'Reinos Divididos', 'Reino del Sur Solo'],
    moments: [
      { label: 'David y Goliat',
        image: require('../../assets/timeline/david-goliat.jpg'), reference: '1 Samuel 17' },
      { label: 'El templo de Salomón',
        image: require('../../assets/timeline/templo-salomon.jpg'), reference: '1 Reyes 8' },
      { label: 'Elías en el Carmelo',
        image: require('../../assets/timeline/elias-carmelo.jpg'), reference: '1 Reyes 18' },
      { label: 'La caída de Jerusalén',
        image: require('../../assets/timeline/caida-jerusalen.jpg'), reference: '2 Reyes 25' },
    ],
  },
  {
    id: 'exilio',
    image: require('../../assets/timeline/era-exilio.jpg'),
    name: 'Exilio y Regreso',
    icon: 'castle',
    color: '#5f7a3a',
    dates: '586 – 400 a.C.',
    booksLabel: 'Daniel · Esdras · Nehemías · Ester · Hageo – Malaquías',
    testament: 'OT',
    bookNumbers: [15, 16, 17, 27, 37, 38, 39],
    sourceEras: ['Exilio Babilónico', 'Restauración', 'Silencio'],
    moments: [
      { label: 'Daniel en el foso',
        image: require('../../assets/timeline/daniel-foso.jpg'), reference: 'Daniel 6' },
      { label: 'El decreto de Ciro',
        image: require('../../assets/timeline/decreto-ciro.jpg'), reference: 'Esdras 1' },
      { label: 'Ester ante el rey',
        image: require('../../assets/timeline/ester-rey.jpg'), reference: 'Ester 5' },
      { label: 'Los muros de Nehemías',
        image: require('../../assets/timeline/muros-nehemias.jpg'), reference: 'Nehemías 6' },
    ],
  },
  {
    id: 'jesus',
    image: require('../../assets/timeline/era-jesus.jpg'),
    name: 'Jesús y la Iglesia',
    icon: 'cross',
    color: '#3a5a8c',
    dates: '6 a.C. – 100 d.C.',
    booksLabel: 'Mateo – Apocalipsis',
    testament: 'NT',
    bookNumbers: Array.from({ length: 27 }, (_, i) => 40 + i),
    sourceEras: ['Vida de Cristo', 'Resurrección', 'Iglesia Primitiva', 'Ministerio de Pablo', 'Escritura del NT', 'Persecución', 'Cumplimiento Profético', 'Fin de la Era Apostólica'],
    moments: [
      { label: 'El nacimiento',
        image: require('../../assets/timeline/nacimiento.jpg'), reference: 'Lucas 2' },
      { label: 'El Sermón del Monte',
        image: require('../../assets/timeline/sermon-monte.jpg'), reference: 'Mateo 5' },
      { label: 'La crucifixión',
        image: require('../../assets/timeline/crucifixion.jpg'), reference: 'Juan 19' },
      { label: 'Pentecostés',
        image: require('../../assets/timeline/pentecostes.jpg'), reference: 'Hechos 2' },
    ],
  },
];

const SPINE_COLORS = ['#d9a441', '#c97b4a', '#8a5a2b', '#5f7a3a', '#3a5a8c'] as const;

interface EraProgress {
  read: number;
  total: number;
  pct: number;
}

const TimelineScreen: React.FC<TimelineScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTestament, setSelectedTestament] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [expandedEra, setExpandedEra] = useState<string | null>(null);
  const [lastPosition, setLastPosition] = useState<LastPosition | null>(null);
  const [eraProgress, setEraProgress] = useState<Record<string, EraProgress>>({});
  const [overallPct, setOverallPct] = useState(0);
  const [streak, setStreak] = useState(0);

  // Eventos reales agrupados por macro-era (desde las eras fuente).
  const eventsByMacro = useMemo(() => {
    const sourceEras = TimelineService.getEras();
    const byName = new Map(sourceEras.map((e) => [e.name, e.events]));
    const map = new Map<string, TimelineEvent[]>();
    for (const macro of MACRO_ERAS) {
      const events: TimelineEvent[] = [];
      for (const name of macro.sourceEras) {
        const list = byName.get(name);
        if (list) events.push(...list);
      }
      map.set(macro.id, events);
    }
    return map;
  }, []);

  // Avance real: historial de capítulos leídos + posición actual + racha.
  const loadProgress = useCallback(async () => {
    try {
      const [books, history, position, streakDays] = await Promise.all([
        BibleService.getBooks(),
        userDataService.listHistory(500),
        userDataService.getLastPosition(),
        DevocionalService.getStreak().catch(() => 0),
      ]);
      setLastPosition(position);
      setStreak(streakDays || 0);

      const readKeys = new Set(history.map((h) => `${h.book_id}:${h.chapter}`));
      const chaptersByBook = new Map<number, number>();
      const idToNumber = new Map<number, number>();
      let totalChapters = 0;
      for (const b of books as any[]) {
        const num = b.book_number ?? b.id;
        const count = b.chapters ?? b.chapters_count ?? 0;
        if (num && count) {
          chaptersByBook.set(num, count);
          idToNumber.set(b.id, num);
          totalChapters += count;
        }
      }
      // El historial guarda book_id; se traduce a book_number canónico.
      const readByNumber = new Set<string>();
      history.forEach((h) => {
        const num = idToNumber.get(h.book_id) ?? h.book_id;
        readByNumber.add(`${num}:${h.chapter}`);
      });
      void readKeys;

      const progress: Record<string, EraProgress> = {};
      let readTotal = 0;
      for (const macro of MACRO_ERAS) {
        let total = 0;
        let read = 0;
        for (const num of macro.bookNumbers) {
          total += chaptersByBook.get(num) || 0;
          for (let ch = 1; ch <= (chaptersByBook.get(num) || 0); ch++) {
            if (readByNumber.has(`${num}:${ch}`)) read++;
          }
        }
        progress[macro.id] = {
          read,
          total,
          pct: total > 0 ? Math.round((read / total) * 100) : 0,
        };
        readTotal += read;
      }
      setEraProgress(progress);
      setOverallPct(totalChapters > 0 ? Math.round((readTotal / totalChapters) * 100) : 0);
    } catch (error) {
      console.error('[Timeline] progress error:', error);
    }
  }, []);

  useEffect(() => { loadProgress(); }, [loadProgress]);

  const currentEraId = useMemo(() => {
    if (!lastPosition) return null;
    const num = lastPosition.book_id;
    const macro = MACRO_ERAS.find((m) => m.bookNumbers.includes(num));
    return macro ? macro.id : null;
  }, [lastPosition]);

  useEffect(() => {
    if (currentEraId && expandedEra === null) setExpandedEra(currentEraId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentEraId]);

  const filteredEras = useMemo(() => {
    let eras = MACRO_ERAS;
    if (selectedTestament !== 'ALL') {
      eras = eras.filter((era) => era.testament === selectedTestament);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      eras = eras.filter((era) =>
        era.name.toLowerCase().includes(q) ||
        (eventsByMacro.get(era.id) || []).some((event) =>
          event.event.toLowerCase().includes(q) ||
          event.description.toLowerCase().includes(q)
        )
      );
    }
    return eras;
  }, [selectedTestament, searchQuery, eventsByMacro]);

  const toggleEra = (eraId: string) => {
    setExpandedEra(expandedEra === eraId ? null : eraId);
  };

  const shareEvent = async (event: TimelineEvent) => {
    try {
      await Share.share({
        message: formatTimelineShareText(event),
        title: event.event,
      });
    } catch (error) {
      console.error('Error sharing event:', error);
    }
  };

  const renderEra = (era: MacroEra) => {
    const isExpanded = expandedEra === era.id;
    const isCurrent = currentEraId === era.id;
    const progress = eraProgress[era.id];
    const complete = !!progress && progress.total > 0 && progress.read >= progress.total;
    const events = eventsByMacro.get(era.id) || [];

    return (
      <View key={era.id} style={styles.eraRow}>
        {/* Nodo sobre la espina */}
        <View style={styles.railContainer}>
          <View
            style={[
              styles.eraNode,
              { backgroundColor: era.color },
              isCurrent && styles.eraNodeCurrent,
              complete && styles.eraNodeComplete,
            ]}
          >
            {complete && <Ionicons name="checkmark" size={11} color="#fff" />}
          </View>
        </View>

        <View
          style={[
            styles.eraCard,
            isCurrent && styles.eraCardCurrent,
          ]}
        >
          {/* Banner cinematográfico de la era */}
          <View style={styles.eraBannerWrap}>
            <Image source={era.image} style={styles.eraBanner} resizeMode="cover" />
            <LinearGradient
              colors={['transparent', 'rgba(46,32,10,0.38)']}
              style={styles.eraBannerShade}
            />
            <View style={[styles.eraBannerBar, { backgroundColor: era.color }]} />
          </View>
          <TouchableOpacity
            style={styles.eraHeader}
            onPress={() => toggleEra(era.id)}
            activeOpacity={0.7}
          >
            <View style={[styles.eraIconBubble, { backgroundColor: era.color }]}>
              <MaterialCommunityIcons name={era.icon as any} size={20} color="#fff" />
            </View>
            <View style={styles.eraHeaderText}>
              <Text style={styles.eraName}>{era.name}</Text>
              <Text style={styles.eraDate}>{era.dates} · {era.booksLabel}</Text>
            </View>
            {isCurrent && (
              <View style={styles.hereBadge}>
                <Text style={styles.hereBadgeText}>ESTÁS AQUÍ</Text>
              </View>
            )}
            <Ionicons
              name={isExpanded ? 'chevron-up' : 'chevron-down'}
              size={22}
              color={GOLD}
            />
          </TouchableOpacity>

          {/* Barra de avance de la era (historial real de lectura) */}
          {progress && progress.total > 0 && (
            <View style={styles.progressWrap}>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { backgroundColor: era.color, width: `${progress.pct}%` },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {complete
                  ? 'Era completa ✓'
                  : `${progress.read} de ${progress.total} capítulos · ${progress.pct}%`}
              </Text>
            </View>
          )}

          {/* Momentos clave de la era actual: saltos directos al pasaje */}
          {isCurrent && (
            <View style={styles.momentsWrap}>
              <View style={styles.momentsRow}>
                {era.moments.map((moment, idx) => (
                  <TouchableOpacity
                    key={moment.label}
                    style={styles.momentChip}
                    onPress={() => openBibleReference(navigation, moment.reference)}
                    activeOpacity={0.75}
                  >
                    <Image source={moment.image} style={styles.momentThumb} resizeMode="cover" />
                    <Text style={styles.momentChipText}>
                      {idx === 0 ? '▶ ' : ''}{moment.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {lastPosition && (
                <TouchableOpacity
                  onPress={() => openBibleReference(navigation, `${lastPosition.book_name} ${lastPosition.chapter}`)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.continueText}>
                    Continuar leyendo → {lastPosition.book_name} {lastPosition.chapter}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {isExpanded && (
            <View style={styles.eventsContainer}>
              <Text style={styles.eventsTitle}>{events.length} eventos de la era</Text>
              {events.map((event) => (
                <View key={event.id} style={styles.eventItem}>
                  <View style={[styles.eventDot, { backgroundColor: era.color }]} />
                  <TouchableOpacity
                    style={styles.eventBody}
                    onPress={() => navigation.navigate('TimelineEventDetail', { eventId: event.id })}
                    activeOpacity={0.7}
                  >
                    <View style={styles.eventTopRow}>
                      <Text style={styles.eventYear}>
                        {event.dateDisplay || (event.yearBC ? `${event.yearBC} a.C.` : `${event.yearAD} d.C.`)}
                      </Text>
                      <TouchableOpacity
                        style={styles.shareButton}
                        onPress={() => shareEvent(event)}
                        accessibilityLabel={`Compartir ${event.event}`}
                      >
                        <Ionicons name="share-outline" size={18} color={GOLD} />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.eventTitle} numberOfLines={2}>{event.event}</Text>
                    <TouchableOpacity
                      style={styles.eventReference}
                      onPress={() => openBibleReference(navigation, event.reference)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="book" size={13} color={INK_MUTED} />
                      <Text style={styles.eventReferenceText}>{event.reference}</Text>
                      <Ionicons name="chevron-forward" size={13} color={INK_MUTED} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Encabezado amanecer (familia MAYORDOMO) */}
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
          <Text style={styles.heroEyebrow}>TZOTZIL BIBLE · RECORRIDO</Text>
          <View style={styles.backButtonSpacer} />
        </View>
        <Text style={styles.heroTitle}>Cronología Viva</Text>
        <Text style={styles.heroSubtitle}>
          La historia completa, era por era — toca y lee.
        </Text>
        <View style={styles.heroChips}>
          <View style={styles.heroChipLight}>
            <MaterialCommunityIcons name="book-open-page-variant" size={14} color={GOLD_DEEP} />
            <Text style={styles.heroChipLightText}>Tu avance: {overallPct}%</Text>
          </View>
          {streak > 0 && (
            <View style={styles.heroChipDark}>
              <MaterialCommunityIcons name="fire" size={14} color="#ffe9b0" />
              <Text style={styles.heroChipDarkText}>Racha: {streak} días</Text>
            </View>
          )}
        </View>
        <View style={styles.heroProgressTrack}>
          <View style={[styles.heroProgressFill, { width: `${overallPct}%` }]} />
        </View>
      </LinearGradient>

      {/* Buscar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={19} color={INK_MUTED} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar eventos, personas..."
          placeholderTextColor={INK_MUTED}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={19} color={INK_MUTED} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filtro por testamento */}
      <View style={styles.filterContainer}>
        {([
          { key: 'ALL', label: 'Todos' },
          { key: 'OT', label: 'Antiguo Testamento' },
          { key: 'NT', label: 'Nuevo Testamento' },
        ] as const).map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[
              styles.filterButton,
              selectedTestament === f.key && styles.filterButtonActive,
            ]}
            onPress={() => setSelectedTestament(f.key)}
          >
            <Text
              style={[
                styles.filterButtonText,
                selectedTestament === f.key && styles.filterButtonTextActive,
              ]}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Línea del tiempo con espina en degradado */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.timelineWrap}>
          <LinearGradient
            colors={[...SPINE_COLORS]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.spine}
          />
          {filteredEras.length > 0 ? (
            filteredEras.map(renderEra)
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={56} color="#d8cdb4" />
              <Text style={styles.emptyStateText}>No se encontraron eventos</Text>
            </View>
          )}
        </View>
        {/* Líneas de tiempo proféticas (interpretación historicista) — acceso desde Cronología */}
        <View style={styles.prophecySection}>
          <Text style={styles.prophecySectionTitle}>Líneas proféticas</Text>
          <Text style={styles.prophecySectionSub}>
            Dos cadenas de fechas que la profecía marcó y la historia cumplió.
          </Text>
          <TouchableOpacity
            style={styles.prophecyCard}
            onPress={() => navigation.navigate('Prophecy2300')}
            activeOpacity={0.85}
          >
            <Image
              source={require('../../assets/prophecy/2300/gran-chasco-1844.jpg')}
              style={styles.prophecyCardImage}
              resizeMode="cover"
            />
            <LinearGradient
              colors={['transparent', 'rgba(24,14,2,0.85)']}
              style={styles.prophecyCardShade}
            />
            <View style={styles.prophecyCardText}>
              <Text style={styles.prophecyCardYears}>457 a.C. → 1844</Text>
              <Text style={styles.prophecyCardTitle}>Los 2,300 días — Daniel 8:14</Text>
              <Text style={styles.prophecyCardSub}>
                Del decreto de Artajerjes al 22 de octubre de 1844 · 9 eventos con imagen y texto
              </Text>
            </View>
            <Ionicons name="chevron-forward-circle" size={28} color="#ffe9b0" style={styles.prophecyCardArrow} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.prophecyCard}
            onPress={() => navigation.navigate('Prophecy1260')}
            activeOpacity={0.85}
          >
            <Image
              source={require('../../assets/prophecy/1260/fin-1260-1798.jpg')}
              style={styles.prophecyCardImage}
              resizeMode="cover"
            />
            <LinearGradient
              colors={['transparent', 'rgba(24,14,2,0.85)']}
              style={styles.prophecyCardShade}
            />
            <View style={styles.prophecyCardText}>
              <Text style={styles.prophecyCardYears}>538 → 1798</Text>
              <Text style={styles.prophecyCardTitle}>Los 1,260 años — Daniel 7 · Apocalipsis</Text>
              <Text style={styles.prophecyCardSub}>
                Supremacía papal, iglesia en el desierto y la herida mortal · 6 eventos con imagen y texto
              </Text>
            </View>
            <Ionicons name="chevron-forward-circle" size={28} color="#ffe9b0" style={styles.prophecyCardArrow} />
          </TouchableOpacity>
        </View>
        <Text style={styles.footerNote}>
          Cada era se abre con sus eventos · tu avance se guarda solo
        </Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: CREAM,
  },
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonSpacer: { width: 36, height: 36 },
  heroEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: GOLD_DEEP,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: INK,
    marginTop: 8,
    fontFamily: 'serif',
  },
  heroSubtitle: {
    fontSize: 12.5,
    color: '#6d4c1e',
    marginTop: 3,
  },
  heroChips: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  heroChipLight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  heroChipLightText: { fontSize: 11.5, fontWeight: '700', color: GOLD_DEEP },
  heroChipDark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(122,74,22,0.88)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  heroChipDarkText: { fontSize: 11.5, fontWeight: '700', color: '#fff' },
  heroProgressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.5)',
    marginTop: 10,
    overflow: 'hidden',
  },
  heroProgressFill: {
    height: 7,
    borderRadius: 4,
    backgroundColor: GOLD_DEEP,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CREAM_CARD,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#eee0c3',
  },
  searchIcon: { marginRight: 8 },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: INK,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 6,
    gap: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e3cf9f',
    backgroundColor: CREAM_CARD,
  },
  filterButtonActive: {
    backgroundColor: GOLD_DEEP,
    borderColor: GOLD_DEEP,
  },
  filterButtonText: {
    fontSize: 11.5,
    color: INK_MUTED,
    textAlign: 'center',
    fontWeight: '600',
  },
  filterButtonTextActive: { color: '#fff' },
  scrollView: { flex: 1 },
  scrollContent: { paddingTop: 8 },
  timelineWrap: {
    marginHorizontal: 16,
    position: 'relative',
  },
  spine: {
    position: 'absolute',
    left: 14,
    top: 18,
    bottom: 18,
    width: 4,
    borderRadius: 3,
    opacity: 0.9,
  },
  eraRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  railContainer: {
    width: 32,
    alignItems: 'center',
  },
  eraNode: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 3,
    borderColor: '#fff',
    marginTop: 20,
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eraNodeCurrent: {
    width: 21,
    height: 21,
    borderRadius: 11,
    marginTop: 18,
  },
  eraNodeComplete: {
    backgroundColor: '#7a9a4d',
  },
  eraCard: {
    flex: 1,
    backgroundColor: CREAM_CARD,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#eee0c3',
    overflow: 'hidden',
    paddingBottom: 10,
  },
  eraCardCurrent: {
    borderWidth: 2,
    borderColor: '#e0aa4e',
    backgroundColor: '#fffaf0',
  },
  eraHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingTop: 12,
    gap: 10,
  },
  eraIconBubble: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eraHeaderText: { flex: 1 },
  eraName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: INK,
    fontFamily: 'serif',
  },
  eraDate: {
    fontSize: 11,
    color: INK_MUTED,
    marginTop: 2,
  },
  hereBadge: {
    backgroundColor: '#c97b4a',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  hereBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: 0.5,
  },
  progressWrap: {
    paddingHorizontal: 13,
    marginTop: 10,
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#f1e7cd',
    overflow: 'hidden',
  },
  progressFill: { height: 5, borderRadius: 3 },
  progressText: {
    fontSize: 10.5,
    color: INK_MUTED,
    marginTop: 5,
  },
  momentsWrap: {
    paddingHorizontal: 13,
    marginTop: 10,
  },
  momentsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  momentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e8d5a8',
    borderRadius: 10,
    paddingLeft: 4,
    paddingRight: 8,
    paddingVertical: 4,
  },
  momentThumb: {
    width: 34,
    height: 34,
    borderRadius: 7,
  },
  eraBannerWrap: {
    height: 104,
    position: 'relative',
  },
  eraBanner: {
    width: '100%',
    height: '100%',
  },
  eraBannerShade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 46,
  },
  eraBannerBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
  },
  momentChipText: {
    fontSize: 11,
    color: INK,
    fontWeight: '600',
  },
  continueText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#a05e1d',
    marginTop: 9,
  },
  eventsContainer: {
    paddingHorizontal: 13,
    marginTop: 10,
  },
  eventsTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: INK_MUTED,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  eventItem: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  eventDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginTop: 14,
    marginRight: 9,
  },
  eventBody: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#f0e6cc',
    backgroundColor: '#fffdf6',
  },
  eventTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eventYear: {
    fontSize: 11,
    fontWeight: '700',
    color: GOLD,
  },
  shareButton: { padding: 4 },
  eventTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: INK,
    marginTop: 2,
  },
  eventReference: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  eventReferenceText: {
    fontSize: 12,
    color: GOLD,
    fontStyle: 'italic',
    textDecorationLine: 'underline',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyStateText: {
    fontSize: 15,
    color: INK_MUTED,
    marginTop: 14,
  },
  prophecySection: {
    marginHorizontal: 16,
    marginTop: 20,
  },
  prophecySectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: INK,
    fontFamily: 'serif',
  },
  prophecySectionSub: {
    fontSize: 12,
    color: INK_MUTED,
    marginTop: 3,
    marginBottom: 12,
  },
  prophecyCard: {
    height: 158,
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e0aa4e',
    position: 'relative',
  },
  prophecyCardImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  prophecyCardShade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 118,
  },
  prophecyCardText: {
    position: 'absolute',
    left: 14,
    right: 52,
    bottom: 12,
  },
  prophecyCardYears: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffe9b0',
    letterSpacing: 0.6,
  },
  prophecyCardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#fff',
    fontFamily: 'serif',
    marginTop: 2,
  },
  prophecyCardSub: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.88)',
    marginTop: 3,
    lineHeight: 15,
  },
  prophecyCardArrow: {
    position: 'absolute',
    right: 12,
    bottom: 14,
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 10.5,
    color: '#a08c62',
    paddingHorizontal: 24,
    marginTop: 2,
  },
});

export default TimelineScreen;
