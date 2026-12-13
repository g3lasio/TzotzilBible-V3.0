import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { MomentsService } from '../services/MomentsService';
import { MomentPreview } from '../types/nevin';
import MainLayout from '../components/MainLayout';
import { useTheme, ThemeColors } from '../theme/ThemeContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const formatRelativeDate = (date: Date): string => {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) {
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours === 0) {
      const diffMins = Math.floor(diffMs / (1000 * 60));
      return diffMins <= 1 ? 'Hace un momento' : `Hace ${diffMins} minutos`;
    }
    return diffHours === 1 ? 'Hace una hora' : `Hace ${diffHours} horas`;
  }
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 7) return `Hace ${diffDays} días`;
  if (diffDays < 30) return `Hace ${Math.floor(diffDays / 7)} semanas`;
  
  return date.toLocaleDateString('es', { day: 'numeric', month: 'short' });
};

export default function MomentsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [moments, setMoments] = useState<MomentPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadMoments = async () => {
    const data = await MomentsService.getAllMoments();
    setMoments(data);
    setLoading(false);
  };

  useFocusEffect(
    useCallback(() => {
      loadMoments();
    }, [])
  );

  useEffect(() => {
    MomentsService.migrateOldHistory();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadMoments();
    setRefreshing(false);
  };

  const handleOpenMoment = async (momentId: string) => {
    await MomentsService.setActiveMoment(momentId);
    navigation.navigate('MainTabs', { screen: 'BibleTab', params: { screen: 'Nevin', params: { momentId } } });
  };

  const handleNewMoment = async () => {
    await MomentsService.createMoment();
    navigation.navigate('MainTabs', { screen: 'BibleTab', params: { screen: 'Nevin' } });
  };

  const handleDeleteMoment = (momentId: string, title: string) => {
    Alert.alert(
      'Eliminar momento',
      `¿Deseas eliminar "${title}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            await MomentsService.deleteMoment(momentId);
            loadMoments();
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <MainLayout title="Momentos" safeBottom>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.system} />
        </View>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Momentos" safeBottom>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.system}
            colors={[colors.system]}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Tus reflexiones</Text>
          <Text style={styles.headerSubtitle}>
            Cada momento guarda un tema o pregunta significativa
          </Text>
        </View>

        <TouchableOpacity style={styles.newMomentButton} onPress={handleNewMoment}>
          <View style={styles.newMomentIcon}>
            <MaterialCommunityIcons name="plus" size={24} color={colors.accentOnFill} />
          </View>
          <Text style={styles.newMomentText}>Iniciar nueva reflexión</Text>
        </TouchableOpacity>

        {moments.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="book-open-variant" size={48} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>Sin momentos aún</Text>
            <Text style={styles.emptySubtitle}>
              Tus conversaciones con Nevin se guardarán aquí como reflexiones significativas
            </Text>
          </View>
        ) : (
          <View style={styles.momentsList}>
            {moments.map((moment) => (
              <TouchableOpacity
                key={moment.id}
                style={styles.momentCard}
                onPress={() => handleOpenMoment(moment.id)}
                onLongPress={() => handleDeleteMoment(moment.id, moment.title)}
              >
                <View style={styles.momentHeader}>
                  <View style={styles.momentIconContainer}>
                    <MaterialCommunityIcons name="creation" size={18} color={colors.accent} />
                  </View>
                  <Text style={styles.momentDate}>
                    {formatRelativeDate(moment.updatedAt)}
                  </Text>
                </View>
                
                <Text style={styles.momentTitle}>{moment.title}</Text>
                
                {moment.summary && (
                  <Text style={styles.momentSummary} numberOfLines={2}>
                    {moment.summary}
                  </Text>
                )}
                
                {moment.themes.length > 0 && (
                  <View style={styles.themesContainer}>
                    {moment.themes.slice(0, 3).map((theme, index) => (
                      <View key={index} style={styles.themeTag}>
                        <Text style={styles.themeText}>{theme}</Text>
                      </View>
                    ))}
                  </View>
                )}
                
                <View style={styles.momentFooter}>
                  <MaterialCommunityIcons name="message-outline" size={14} color={colors.textMuted} />
                  <Text style={styles.messageCount}>
                    {moment.messageCount} {moment.messageCount === 1 ? 'mensaje' : 'mensajes'}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </MainLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '300',
    color: colors.text,
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 20,
  },
  newMomentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  newMomentIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentFill,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  newMomentText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.system,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: colors.text,
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 20,
  },
  momentsList: {
    gap: 12,
  },
  momentCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  momentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  momentIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  momentDate: {
    fontSize: 12,
    color: colors.textMuted,
  },
  momentTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  momentSummary: {
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 20,
    marginBottom: 12,
  },
  themesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  themeTag: {
    backgroundColor: colors.accentSoft,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  themeText: {
    fontSize: 11,
    color: colors.system,
    textTransform: 'lowercase',
  },
  momentFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  messageCount: {
    fontSize: 12,
    color: colors.textMuted,
  },
});
