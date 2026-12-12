import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';

interface VersionPillProps {
  /** Abreviatura visible de la versión activa (ej. «Tzotzil», «RVA2015»). */
  label: string;
  onPress: () => void;
}

/**
 * Selector de versión VISIBLE y permanente para el encabezado.
 * Un solo toque abre el VersionPickerModal. Sigue el tema activo y
 * tiene altura táctil cómoda (40px).
 */
export default function VersionPill({ label, onPress }: VersionPillProps) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={[styles.pill, { backgroundColor: colors.accentContainer, borderColor: colors.accentOnContainer }]}
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={`Versión actual: ${label}. Toca para cambiar de versión`}
    >
      <Text style={[styles.label, { color: colors.accentOnContainer }]} numberOfLines={1}>
        {label}
      </Text>
      <MaterialCommunityIcons name="chevron-down" size={16} color={colors.accentOnContainer} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
});
