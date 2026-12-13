import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TimelineService from '../services/TimelineService';
import { Era, TimelineEvent } from '../types/timeline';
import { useTheme, ThemeColors } from '../theme/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openBibleReference, formatTimelineShareText } from '../utils/openBibleReference';

interface TimelineScreenProps {
  navigation: any;
}

/**
 * Color por era: tonos medios legibles sobre fondo claro y oscuro.
 * Se asigna por la posición de la era en la lista completa (estable
 * aunque se filtre por testamento o búsqueda).
 */
const ERA_COLORS = [
  '#1e7a46', '#7d5ba6', '#4a7c59', '#4a6fa5', '#c0564a',
  '#b03a6b', '#16a085', '#8e44ad', '#c0392b', '#2e6f8e',
];

const CATEGORY_COLORS: { [key: string]: string } = {
  covenant: '#b03a6b',
  miracle: '#2e6f8e',
  conflict: '#c0392b',
  birth: '#4a7c59',
  prophecy: '#7d5ba6',
  death: '#5d6d7e',
  revelation: '#c0564a',
  default: '#607d8b',
};

const TimelineScreen: React.FC<TimelineScreenProps> = ({ navigation }) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTestament, setSelectedTestament] = useState<'ALL' | 'OT' | 'NT'>('ALL');
  const [expandedEra, setExpandedEra] = useState<string | null>(null);

  // Get all eras
  const allEras = useMemo(() => TimelineService.getEras(), []);

  // Filter eras by testament
  const filteredEras = useMemo(() => {
    let eras = allEras;

    if (selectedTestament !== 'ALL') {
      eras = eras.filter(era => era.testament === selectedTestament);
    }

    if (searchQuery.trim()) {
      const lowerQuery = searchQuery.toLowerCase();
      eras = eras.filter(era =>
        era.name.toLowerCase().includes(lowerQuery) ||
        era.events.some(event =>
          event.event.toLowerCase().includes(lowerQuery) ||
          event.description.toLowerCase().includes(lowerQuery)
        )
      );
    }

    return eras;
  }, [allEras, selectedTestament, searchQuery]);

  const toggleEra = (eraName: string) => {
    setExpandedEra(expandedEra === eraName ? null : eraName);
  };

  const navigateToEventDetail = (eventId: string) => {
    navigation.navigate('TimelineEventDetail', { eventId });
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

  const getCategoryColor = (category: string): string =>
    CATEGORY_COLORS[category] || CATEGORY_COLORS.default;

  const renderEra = (era: Era) => {
    const isExpanded = expandedEra === era.name;
    const eraColor = ERA_COLORS[Math.abs(allEras.indexOf(era)) % ERA_COLORS.length];
    const dateRange = era.startYear && era.endYear
      ? `${era.startYear} - ${era.endYear} ${era.testament === 'OT' ? 'a.C.' : 'd.C.'}`
      : 'Fecha desconocida';

    return (
      <View key={era.name} style={styles.eraRow}>
        {/* Línea vertical con nodo de la era */}
        <View style={styles.railContainer}>
          <View style={[styles.railLine, { backgroundColor: colors.border }]} />
          <View style={[styles.eraNode, { backgroundColor: eraColor, borderColor: colors.background }]} />
        </View>

        <View style={[styles.eraCard, { borderColor: colors.border }]}>
          <TouchableOpacity
            style={styles.eraHeader}
            onPress={() => toggleEra(era.name)}
            activeOpacity={0.7}
          >
            <View style={styles.eraHeaderLeft}>
              <View style={styles.eraHeaderText}>
                <Text style={styles.eraName}>{era.name}</Text>
                <Text style={styles.eraDate}>{dateRange}</Text>
              </View>
            </View>
            <View style={styles.eraHeaderRight}>
              <View style={[styles.eventBadge, { backgroundColor: colors.accentSoft }]}>
                <Text style={[styles.eventBadgeText, { color: colors.accent }]}>{era.eventCount} eventos</Text>
              </View>
              <Ionicons
                name={isExpanded ? 'chevron-up' : 'chevron-down'}
                size={24}
                color={colors.accent}
              />
            </View>
          </TouchableOpacity>

          {isExpanded && (
            <View style={styles.eventsContainer}>
              {era.events.map((event) => (
                <View key={event.id} style={styles.eventItem}>
                  <View style={[styles.eventNode, { backgroundColor: getCategoryColor(event.category), borderColor: colors.surface }]} />
                  <TouchableOpacity
                    style={styles.eventBody}
                    onPress={() => navigateToEventDetail(event.id)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.eventTopRow}>
                      <View style={styles.eventDateCircle}>
                        <Text style={styles.eventDateYear}>
                          {event.yearBC ? event.yearBC : event.yearAD}
                        </Text>
                        <Text style={styles.eventDateEra}>
                          {event.yearBC ? 'a.C.' : 'd.C.'}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.shareButton}
                        onPress={() => shareEvent(event)}
                        accessibilityLabel={`Compartir ${event.event}`}
                      >
                        <Ionicons name="share-outline" size={20} color={colors.accent} />
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.eventTitle} numberOfLines={2}>
                      {event.event}
                    </Text>

                    <View style={styles.eventPersons}>
                      {event.keyPersons.slice(0, 3).map((person, idx) => (
                        <View key={idx} style={[styles.personChip, { backgroundColor: colors.accentSoft }]}>
                          <Text style={[styles.personChipText, { color: colors.accent }]}>{person}</Text>
                        </View>
                      ))}
                      {event.keyPersons.length > 3 && (
                        <Text style={styles.morePersons}>
                          +{event.keyPersons.length - 3}
                        </Text>
                      )}
                    </View>

                    <TouchableOpacity
                      style={styles.eventReference}
                      onPress={() => openBibleReference(navigation, event.reference)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="book" size={14} color={colors.textMuted} />
                      <Text style={[styles.eventReferenceText, styles.clickableReference]}>{event.reference}</Text>
                      <Ionicons name="chevron-forward" size={14} color={colors.textMuted} style={{ marginLeft: 4 }} />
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
      {/* Header with Back Button */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Cronología Bíblica</Text>
          <Text style={styles.headerSubtitle}>
            {TimelineService.getMetadata().timeSpan}
          </Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar eventos, personas..."
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Testament Filter */}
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

      {/* Eras List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {filteredEras.length > 0 ? (
          filteredEras.map(era => renderEra(era))
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="search-outline" size={64} color={colors.border} />
            <Text style={styles.emptyStateText}>No se encontraron eventos</Text>
          </View>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
};

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerContent: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: colors.text,
    fontFamily: 'serif',
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 2,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.text,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterButtonActive: {
    backgroundColor: colors.accentFill,
    borderColor: colors.accentFill,
  },
  filterButtonText: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    fontWeight: '600',
  },
  filterButtonTextActive: {
    color: colors.accentOnFill,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
    paddingTop: 4,
  },
  eraRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 16,
  },
  railContainer: {
    width: 24,
    alignItems: 'center',
  },
  railLine: {
    position: 'absolute',
    top: 0,
    bottom: -16,
    width: 2,
  },
  eraNode: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 3,
    marginTop: 22,
    zIndex: 1,
  },
  eraCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  eraHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  eraHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  eraHeaderText: {
    flex: 1,
  },
  eraName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text,
    fontFamily: 'serif',
  },
  eraDate: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  eraHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  eventBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  eventBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  eventsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  eventItem: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  eventNode: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    marginTop: 18,
    marginRight: 10,
  },
  eventBody: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  eventTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  eventDateCircle: {
    minWidth: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  eventDateYear: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text,
  },
  eventDateEra: {
    fontSize: 11,
    color: colors.textMuted,
  },
  shareButton: {
    padding: 6,
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  eventPersons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
    gap: 6,
  },
  personChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  personChipText: {
    fontSize: 11,
  },
  morePersons: {
    fontSize: 11,
    color: colors.textMuted,
    alignSelf: 'center',
  },
  eventReference: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eventReferenceText: {
    fontSize: 12,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  clickableReference: {
    textDecorationLine: 'underline',
    color: colors.accent,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyStateText: {
    fontSize: 16,
    color: colors.textMuted,
    marginTop: 16,
  },
});

export default TimelineScreen;
