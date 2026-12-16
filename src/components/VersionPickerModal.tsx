import React, { useState, useEffect, useMemo } from 'react';
import { View, Modal, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView } from 'react-native';
import { Text } from 'react-native-paper';
import { SECONDARY_VERSIONS, BibleVersion } from '../constants/bibleVersions';
import { versionManager } from '../services/VersionManager';
import { useTheme, ThemeColors } from '../theme/ThemeContext';

interface VersionPickerModalProps {
  visible: boolean;
  selectedVersion: string;
  onSelect: (versionId: string) => void;
  onClose: () => void;
}

/**
 * Selector de versiones (7.1.4): TODAS las versiones viajan incluidas
 * en la app y se instalan localmente en el primer arranque — ya no hay
 * descargas, estados de error de red ni eliminar versiones. Tocar una
 * versión la selecciona; si por alguna razón aún no estuviera instalada
 * (primer arranque en curso), se instala en el momento desde el paquete
 * incluido, sin internet.
 */
export default function VersionPickerModal({ visible, selectedVersion, onSelect, onClose }: VersionPickerModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [installedVersions, setInstalledVersions] = useState<Set<string>>(new Set());
  const [installingId, setInstallingId] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      versionManager.initialize().then(refreshStatus);
    }
  }, [visible]);

  const refreshStatus = () => {
    const ready = new Set<string>();
    for (const version of SECONDARY_VERSIONS) {
      if (versionManager.isVersionInstalled(version.id)) {
        ready.add(version.id);
      }
    }
    setInstalledVersions(ready);
  };

  const handleSelect = async (version: BibleVersion) => {
    if (installedVersions.has(version.id) || installingId) {
      if (installedVersions.has(version.id)) {
        onSelect(version.id);
        onClose();
      }
      return;
    }
    // Instalación local desde el paquete incluido (sin red).
    setInstallingId(version.id);
    const ok = await versionManager.installBundledVersion(version.id);
    setInstallingId(null);
    refreshStatus();
    if (ok) {
      onSelect(version.id);
      onClose();
    }
  };

  const renderVersionItem = (version: BibleVersion) => {
    const isSelected = version.id === selectedVersion;
    const isInstalling = installingId === version.id;
    const isReady = installedVersions.has(version.id);

    return (
      <TouchableOpacity
        key={version.id}
        style={[
          styles.option,
          isSelected && styles.optionSelected,
        ]}
        onPress={() => handleSelect(version)}
        activeOpacity={0.7}
        disabled={isInstalling}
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
            {isInstalling ? (
              <View style={styles.badgeRow}>
                <ActivityIndicator size="small" color={colors.system} />
                <Text style={styles.badgeInstalling}>Preparando…</Text>
              </View>
            ) : isReady ? (
              <Text style={styles.badgeBundled}>Incluida ✓</Text>
            ) : (
              <Text style={styles.badgeBundled}>Incluida</Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // Group versions by language
  const spanishVersions = SECONDARY_VERSIONS.filter(v => v.language === 'es');
  const englishVersions = SECONDARY_VERSIONS.filter(v => v.language === 'en');
  const totalVersions = SECONDARY_VERSIONS.length;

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
              Las {totalVersions} versiones vienen incluidas en la app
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
  badgeInstalling: {
    color: colors.system,
    fontSize: 11,
    marginLeft: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
