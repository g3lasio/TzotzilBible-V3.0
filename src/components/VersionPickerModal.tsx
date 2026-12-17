import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { View, Modal, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Text } from 'react-native-paper';
import { SECONDARY_VERSIONS, BibleVersion } from '../constants/bibleVersions';
import { versionManager, VersionReality } from '../services/VersionManager';
import { useTheme, ThemeColors } from '../theme/ThemeContext';

interface VersionPickerModalProps {
  visible: boolean;
  selectedVersion: string;
  onSelect: (versionId: string) => void;
  onClose: () => void;
}

/**
 * Selector de versiones — TODO INCLUIDO (17-dic-2026).
 *
 * Todas las versiones del catálogo vienen completas dentro de la app
 * desde la instalación: no hay nada que descargar, preparar ni
 * reparar, y tocar una versión la selecciona al instante. La única
 * cifra por fila es su conteo real de versículos medido en la base
 * («Lista ✓ 31,087») — completo por construcción y verificado en
 * tiempo de compilación. Las notas de cobertura siguen siendo las de
 * cada edición (huecos conocidos de su fuente), nunca un estado de
 * instalación.
 */
export default function VersionPickerModal({ visible, selectedVersion, onSelect, onClose }: VersionPickerModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [realities, setRealities] = useState<Map<string, VersionReality>>(new Map());

  const refreshStatus = useCallback(async () => {
    const map = await versionManager.refreshRealStatus().catch(() => null);
    if (map) setRealities(new Map(map));
  }, []);

  useEffect(() => {
    if (!visible) return;
    versionManager.initialize().then(refreshStatus);
    const unsub = versionManager.subscribe(() => {
      const next = new Map<string, VersionReality>();
      for (const v of SECONDARY_VERSIONS) next.set(v.id, versionManager.getVersionStatus(v.id));
      setRealities(next);
    });
    return unsub;
  }, [visible, refreshStatus]);

  const handleSelect = (version: BibleVersion) => {
    onSelect(version.id);
    onClose();
  };

  const renderVersionItem = (version: BibleVersion) => {
    const isSelected = version.id === selectedVersion;
    const reality = realities.get(version.id) ?? versionManager.getVersionStatus(version.id);

    return (
      <TouchableOpacity
        key={version.id}
        style={[
          styles.option,
          isSelected && styles.optionSelected,
        ]}
        onPress={() => handleSelect(version)}
        activeOpacity={0.7}
      >
        <View style={styles.optionContent}>
          <View style={styles.optionLeft}>
            <Text style={[
              styles.optionShortName,
              isSelected && styles.optionTextSelected,
              { color: version.color },
            ]}>
              {version.shortName}
            </Text>
            <View style={styles.optionInfo}>
              <Text style={[
                styles.optionName,
                isSelected && styles.optionNameSelected,
              ]} numberOfLines={1}>
                {version.name}
              </Text>
              {version.coverage && version.coverage < 100 && (
                <Text style={styles.coverageText}>
                  {version.coverage}% cobertura
                </Text>
              )}
              {version.dataNote && (
                <Text style={styles.coverageText} numberOfLines={2}>
                  {version.dataNote}
                </Text>
              )}
            </View>
          </View>
          <View style={styles.optionRight}>
            <Text style={styles.badgeBundled}>
              Lista ✓ {reality.realCount.toLocaleString('es-MX')}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // Group versions by language
  const spanishVersions = SECONDARY_VERSIONS.filter(v => v.language === 'es');
  const englishVersions = SECONDARY_VERSIONS.filter(v => v.language === 'en');

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={styles.container} onStartShouldSetResponder={() => true}>
          <View style={styles.header}>
            <Text style={styles.headerText}>Versiones de la Biblia</Text>
            <Text style={styles.headerSubtext}>
              Todas vienen incluidas en la app, completas desde la instalación
            </Text>
          </View>

          <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={true}>
            {/* Spanish Versions Section */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Español</Text>
              <Text style={styles.sectionCount}>{spanishVersions.length} versiones</Text>
            </View>
            {spanishVersions.map(renderVersionItem)}

            {/* English Versions Section */}
            {englishVersions.length > 0 && (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>English</Text>
                  <Text style={styles.sectionCount}>{englishVersions.length} version{englishVersions.length > 1 ? 's' : ''}</Text>
                </View>
                {englishVersions.map(renderVersionItem)}
              </>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Sin descargas: todo el texto bíblico ya vive en tu teléfono.
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
    minWidth: 320,
    maxWidth: 380,
    maxHeight: '80%',
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  headerText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  headerSubtext: {
    color: colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 2,
  },
  scrollArea: {
    maxHeight: 450,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: colors.surfaceAlt,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sectionTitle: {
    color: colors.system,
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  sectionCount: {
    color: colors.textMuted,
    fontSize: 10,
  },
  option: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  optionSelected: {
    backgroundColor: colors.accentSoft,
  },
  optionContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  optionInfo: {
    flex: 1,
    marginRight: 8,
  },
  optionShortName: {
    fontSize: 14,
    fontWeight: 'bold',
    width: 65,
  },
  optionName: {
    color: colors.textMuted,
    fontSize: 11,
  },
  optionNameSelected: {
    color: colors.text,
  },
  coverageText: {
    color: colors.textMuted,
    fontSize: 9,
    marginTop: 1,
  },
  optionRight: {
    alignItems: 'flex-end',
    minWidth: 70,
  },
  optionTextSelected: {
    fontWeight: 'bold',
  },
  badgeBundled: {
    color: colors.system,
    fontSize: 11,
    fontWeight: '600',
  },
  footer: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: colors.surfaceAlt,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerText: {
    color: colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
  },
});
