import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share as RNShare,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TimelineService from '../services/TimelineService';
import { useTheme, ThemeColors } from '../theme/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openBibleReference, formatTimelineShareText } from '../utils/openBibleReference';
import { TimelineEvent } from '../types/timeline';

interface TimelineEventDetailScreenProps {
  navigation: any;
  route: {
    params: {
      eventId: string;
    };
  };
}

const TimelineEventDetailScreen: React.FC<TimelineEventDetailScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { eventId } = route.params;

  const event = useMemo(() => TimelineService.getEventById(eventId), [eventId]);
  const relatedEvents = useMemo(
    () => TimelineService.getRelatedEvents(eventId, 5),
    [eventId]
  );

  if (!event) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color={colors.border} />
          <Text style={styles.errorText}>Evento no encontrado</Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>Volver</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const handleShare = async () => {
    try {
      await RNShare.share({
        message: formatTimelineShareText(event),
        title: event.event,
      });
    } catch (error) {
      console.error('Error sharing event:', error);
    }
  };

  const handleVersePress = (verseRef: string) => {
    openBibleReference(navigation, verseRef);
  };

  const getCertaintyLabel = (level: string): string => {
    const labels: { [key: string]: string } = {
      tradicional: 'Cronología Tradicional',
      histórico: 'Histórico',
      arqueológico: 'Arqueológico',
    };
    return labels[level] || level;
  };

  const getCertaintyColor = (level: string): string => {
    const colors: { [key: string]: string } = {
      tradicional: '#9B59B6',
      histórico: '#3498DB',
      arqueológico: '#27AE60',
    };
    return colors[level] || '#95A5A6';
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          Evento Bíblico
        </Text>
        <TouchableOpacity style={styles.headerButton} onPress={handleShare}>
          <Ionicons name="share-outline" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {/* Date Badge */}
        <View style={styles.dateBadge}>
          <Text style={styles.dateBadgeText}>{event.dateDisplay}</Text>
        </View>

        {/* Event Title */}
        <Text style={styles.eventTitle}>{event.event}</Text>

        {/* Era and Testament */}
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={16} color={colors.textMuted} />
            <Text style={styles.metaText}>{event.era}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="book-outline" size={16} color={colors.textMuted} />
            <Text style={styles.metaText}>
              {event.testament === 'OT' ? 'Antiguo Testamento' : 'Nuevo Testamento'}
            </Text>
          </View>
        </View>

        {/* Description */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Descripción</Text>
          <Text style={styles.description}>{event.description}</Text>
        </View>

        {/* Key Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Información Clave</Text>

          {/* Persons */}
          {event.keyPersons.length > 0 && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Personas:</Text>
              <View style={styles.personsList}>
                {event.keyPersons.map((person, idx) => (
                  <View key={idx} style={styles.personChip}>
                    <Ionicons name="person" size={12} color={colors.system} />
                    <Text style={styles.personChipText}>{person}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Location */}
          {event.location && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Ubicación:</Text>
              <View style={styles.locationChip}>
                <Ionicons name="location" size={14} color={colors.system} />
                <Text style={styles.locationText}>{event.location}</Text>
              </View>
            </View>
          )}

          {/* Certainty Level */}
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Certeza:</Text>
            <View
              style={[
                styles.certaintyBadge,
                { backgroundColor: getCertaintyColor(event.certaintyLevel) },
              ]}
            >
              <Text style={styles.certaintyText}>
                {getCertaintyLabel(event.certaintyLevel)}
              </Text>
            </View>
          </View>
        </View>

        {/* Significance */}
        {event.significance && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Significado</Text>
            <Text style={styles.significance}>{event.significance}</Text>
          </View>
        )}

        {/* Biblical References */}
        {event.relatedVerses.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Referencias Bíblicas</Text>
            {event.relatedVerses.map((verse, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.verseItem}
                onPress={() => handleVersePress(verse)}
              >
                <Ionicons name="book" size={16} color={colors.system} />
                <Text style={styles.verseText}>{verse}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.border} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Related Events */}
        {relatedEvents.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Eventos Relacionados</Text>
            {relatedEvents.map((relatedEvent) => (
              <TouchableOpacity
                key={relatedEvent.id}
                style={styles.relatedEventItem}
                onPress={() => {
                  navigation.push('TimelineEventDetail', { eventId: relatedEvent.id });
                }}
              >
                <View style={styles.relatedEventDate}>
                  <Text style={styles.relatedEventDateText}>
                    {relatedEvent.dateDisplay}
                  </Text>
                </View>
                <View style={styles.relatedEventContent}>
                  <Text style={styles.relatedEventTitle} numberOfLines={2}>
                    {relatedEvent.event}
                  </Text>
                  <Text style={styles.relatedEventEra}>{relatedEvent.era}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.border} />
              </TouchableOpacity>
            ))}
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
  },
  headerButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
    textAlign: 'center',
    fontFamily: 'serif',
  },
  scrollView: {
    flex: 1,
  },
  dateBadge: {
    alignSelf: 'center',
    backgroundColor: colors.accentFill,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 20,
    marginBottom: 16,
  },
  dateBadgeText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.accentOnFill,
  },
  eventTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
    textAlign: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
    fontFamily: 'serif',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    marginBottom: 20,
    gap: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 13,
    color: colors.textMuted,
  },
  section: {
    backgroundColor: colors.surface,
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 12,
    fontFamily: 'serif',
  },
  description: {
    fontSize: 15,
    color: colors.text,
    lineHeight: 24,
  },
  infoRow: {
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 6,
  },
  personsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  personChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  personChipText: {
    fontSize: 13,
    color: colors.system,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationText: {
    fontSize: 14,
    color: colors.text,
  },
  certaintyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  certaintyText: {
    fontSize: 13,
    color: colors.surface,
    fontWeight: '600',
  },
  significance: {
    fontSize: 15,
    color: colors.text,
    lineHeight: 24,
    fontStyle: 'italic',
  },
  verseItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    marginBottom: 8,
    gap: 10,
  },
  verseText: {
    flex: 1,
    fontSize: 14,
    color: colors.system,
    fontWeight: '500',
  },
  relatedEventItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 8,
    marginBottom: 8,
    gap: 12,
  },
  relatedEventDate: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  relatedEventDateText: {
    fontSize: 11,
    color: colors.system,
    fontWeight: '600',
  },
  relatedEventContent: {
    flex: 1,
  },
  relatedEventTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  relatedEventEra: {
    fontSize: 12,
    color: colors.textMuted,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  errorText: {
    fontSize: 18,
    color: colors.textMuted,
    marginTop: 16,
    marginBottom: 24,
  },
  backButton: {
    backgroundColor: colors.accentFill,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    fontSize: 16,
    color: colors.accentOnFill,
    fontWeight: '600',
  },
});

export default TimelineEventDetailScreen;
