import React, { useState, useEffect, useMemo } from 'react';
import { View, Modal, TouchableOpacity, StyleSheet, Platform, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { Text } from 'react-native-paper';
import { SECONDARY_VERSIONS, BibleVersion } from '../constants/bibleVersions';
import { versionManager, VersionDownloadProgress } from '../services/VersionManager';
import { useTheme, ThemeColors } from '../theme/ThemeContext';

interface VersionPickerModalProps {
  visible: boolean;
  selectedVersion: string;
  onSelect: (versionId: string) => void;
  onClose: () => void;
}

export default function VersionPickerModal({ visible, selectedVersion, onSelect, onClose }: VersionPickerModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [downloadStates, setDownloadStates] = useState<Record<string, VersionDownloadProgress>>({});
  const [downloadedVersions, setDownloadedVersions] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (visible) {
      versionManager.initialize().then(refreshDownloadStatus);
    }
  }, [visible]);

  const refreshDownloadStatus = () => {
    const downloaded = new Set<string>();
    for (const version of SECONDARY_VERSIONS) {
      if (version.isBundled || versionManager.isVersionDownloaded(version.id)) {
        downloaded.add(version.id);
      }
    }
    setDownloadedVersions(downloaded);
  };

  const handleSelect = (version: BibleVersion) => {
    if (version.isBundled) {
      onSelect(version.id);
      onClose();
      return;
    }

    if (downloadedVersions.has(version.id)) {
      onSelect(version.id);
      onClose();
      return;
    }

    handleDownload(version);
  };

  const handleDownload = async (version: BibleVersion) => {
    setDownloadStates(prev => ({
      ...prev,
      [version.id]: { versionId: version.id, progress: 0, status: 'downloading' }
    }));

    let downloadError: string | undefined;
    const success = await versionManager.downloadVersion(version.id, (progress) => {
      if (progress.error) downloadError = progress.error;
      setDownloadStates(prev => ({
        ...prev,
        [version.id]: progress
      }));
    });

    if (success) {
      refreshDownloadStatus();
      onSelect(version.id);
      onClose();
    } else {
      // La causa real viaja en el detalle: culpar siempre a la conexión
      // escondía el fallo verdadero y lo hacía indiagnosticable.
      const detail = downloadError
        ? `\n\nDetalle: ${downloadError}`
        : ' Verifica tu conexión a internet e intenta de nuevo.';
      if (Platform.OS === 'web') {
        alert(`Error al descargar ${version.name}.${detail}`);
      } else {
        Alert.alert(
          'Error de Descarga',
          `No se pudo descargar ${version.name}.${detail}`,
          [{ text: 'OK' }]
        );
      }
    }
  };

  const handleDelete = async (version: BibleVersion) => {
    if (Platform.OS === 'web') {
      if (confirm(`¿Eliminar ${version.name}?`)) {
        await versionManager.deleteVersion(version.id);
        refreshDownloadStatus();
      }
    } else {
      Alert.alert(
        'Eliminar Versión',
        `¿Deseas eliminar ${version.name} del dispositivo?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { 
            text: 'Eliminar', 
            style: 'destructive',
            onPress: async () => {
              await versionManager.deleteVersion(version.id);
              refreshDownloadStatus();
            }
          }
        ]
      );
    }
  };

  const getVersionStatus = (version: BibleVersion): 'bundled' | 'downloaded' | 'downloading' | 'available' | 'error' => {
    if (version.isBundled) return 'bundled';
    
    const downloadState = downloadStates[version.id];
    if (downloadState) {
      if (downloadState.status === 'downloading' || downloadState.status === 'processing') return 'downloading';
      if (downloadState.status === 'error') return 'error';
    }
    
    if (downloadedVersions.has(version.id)) return 'downloaded';
    return 'available';
  };

  const renderStatusBadge = (version: BibleVersion) => {
    const status = getVersionStatus(version);
    const downloadState = downloadStates[version.id];

    switch (status) {
      case 'bundled':
        return <Text style={styles.badgeBundled}>Incluida</Text>;
      case 'downloaded':
        return (
          <View style={styles.badgeRow}>
            <Text style={styles.badgeDownloaded}>✓</Text>
            <TouchableOpacity 
              onPress={(e) => { e.stopPropagation(); handleDelete(version); }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.deleteBtn}>✕</Text>
            </TouchableOpacity>
          </View>
        );
      case 'downloading':
        return (
          <View style={styles.badgeRow}>
            <ActivityIndicator size="small" color={colors.system} />
            <Text style={styles.badgeDownloading}>
              {downloadState?.progress || 0}%
            </Text>
          </View>
        );
      case 'error':
        return <Text style={styles.badgeError}>Error - Reintentar</Text>;
      case 'available':
        return (
          <Text style={styles.badgeDownload}>
            ↓ {version.downloadSizeMB || '~5'}MB
          </Text>
        );
    }
  };

  // Group versions by language
  const spanishVersions = SECONDARY_VERSIONS.filter(v => v.language === 'es');
  const englishVersions = SECONDARY_VERSIONS.filter(v => v.language === 'en');

  const renderVersionItem = (version: BibleVersion) => {
    const isSelected = version.id === selectedVersion;
    const status = getVersionStatus(version);
    const isDownloading = status === 'downloading';
    
    return (
      <TouchableOpacity
        key={version.id}
        style={[
          styles.option,
          isSelected && styles.optionSelected,
          isDownloading && styles.optionDownloading,
        ]}
        onPress={() => !isDownloading && handleSelect(version)}
        activeOpacity={isDownloading ? 1 : 0.7}
        disabled={isDownloading}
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
            {renderStatusBadge(version)}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const downloadedCount = downloadedVersions.size;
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
              {downloadedCount} de {totalVersions} disponibles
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
              {versionManager.getTotalStorageMB() > 0 
                ? `Almacenamiento: ${versionManager.getTotalStorageMB()} MB`
                : 'Toca una versión para descargarla'}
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
  optionDownloading: {
    backgroundColor: colors.accentSoft,
    opacity: 0.8,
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
  optionText: {
    color: colors.text,
    fontSize: 16,
    textAlign: 'center',
  },
  optionTextSelected: {
    fontWeight: 'bold',
  },
  badgeBundled: {
    color: colors.system,
    fontSize: 11,
    fontWeight: '600',
  },
  badgeDownloaded: {
    color: colors.system,
    fontSize: 14,
    fontWeight: 'bold',
  },
  badgeDownload: {
    color: colors.system,
    fontSize: 11,
    fontWeight: '600',
  },
  badgeDownloading: {
    color: colors.system,
    fontSize: 11,
    marginLeft: 6,
  },
  badgeError: {
    color: colors.danger,
    fontSize: 11,
    fontWeight: '600',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deleteBtn: {
    color: colors.textMuted,
    fontSize: 14,
    padding: 4,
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
