import { useCallback, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { getVersionById, type BibleVersion } from '../constants/bibleVersions';

/**
 * Mismo mecanismo de estado que usa VersesScreen: la versión secundaria
 * activa vive en AsyncStorage bajo esta llave. Nada de estado paralelo.
 */
export const SELECTED_VERSION_KEY = 'selected_secondary_version';
export const DEFAULT_SECONDARY_VERSION = 'rv1960';

export const getAvailableSecondaryVersion = (versionId: string): BibleVersion => {
  const version = getVersionById(versionId);
  if (version && version.isAvailable && !version.isPrimary) {
    return version;
  }
  const defaultVersion = getVersionById(DEFAULT_SECONDARY_VERSION);
  return defaultVersion!;
};

/**
 * Lee la versión secundaria activa cada vez que la pantalla gana foco
 * (así refleja cambios hechos en otra pantalla) y permite cambiarla
 * persistiendo en la misma llave compartida.
 */
export function useActiveSecondaryVersion() {
  const [versionId, setVersionId] = useState<string>(DEFAULT_SECONDARY_VERSION);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const saved = await AsyncStorage.getItem(SELECTED_VERSION_KEY);
        if (cancelled) return;
        if (saved) {
          const version = getVersionById(saved);
          if (version && version.isAvailable && !version.isPrimary) {
            setVersionId(saved);
            return;
          }
        }
        setVersionId(DEFAULT_SECONDARY_VERSION);
      })();
      return () => {
        cancelled = true;
      };
    }, [])
  );

  const selectVersion = useCallback(async (id: string) => {
    const version = getVersionById(id);
    if (version && version.isAvailable && !version.isPrimary) {
      setVersionId(id);
      await AsyncStorage.setItem(SELECTED_VERSION_KEY, id);
    }
  }, []);

  return {
    versionId,
    version: getAvailableSecondaryVersion(versionId),
    selectVersion,
  };
}
