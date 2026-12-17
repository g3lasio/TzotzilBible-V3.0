import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import { versionManager, BundledInstallState } from '../services/VersionManager';
import { getVersionById } from '../constants/bibleVersions';
import { useTheme } from '../theme/ThemeContext';

/**
 * Franja de preparación de versiones incluidas (7.1.5).
 *
 * Sustituye la instalación silenciosa en segundo plano de 7.1.4: el
 * estado es VISIBLE y sin trampas — el usuario puede seguir leyendo
 * Tzotzil/RV1960 mientras las demás se preparan, la franja dice qué
 * versión va, cuántas faltan y cuáles ya quedaron verificadas en la
 * base («NVI ✓ 31,087»). Si la app se cierra a mitad, al volver la
 * reconciliación reanuda y la franja regresa. Si algo queda
 * incompleto, la franja se queda con botón «Reintentar»: ningún
 * estado es un callejón sin salida.
 */
export default function BundledVersionsBanner() {
  const { colors } = useTheme();
  const [state, setState] = useState<BundledInstallState>(() => versionManager.getInstallState());
  const [dismissedDone, setDismissedDone] = useState(false);
  const doneTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const update = () => setState(versionManager.getInstallState());
    update();
    const unsub = versionManager.subscribe(update);
    // Arranque visible de la reconciliación (idempotente en el servicio).
    versionManager.ensureBundledVersions().catch(() => {});
    return unsub;
  }, []);

  useEffect(() => {
    if (state.phase === 'done') {
      setDismissedDone(false);
      if (doneTimer.current) clearTimeout(doneTimer.current);
      doneTimer.current = setTimeout(() => setDismissedDone(true), 6000);
    }
    return () => { if (doneTimer.current) clearTimeout(doneTimer.current); };
  }, [state.phase]);

  if (state.phase === 'idle') return null;
  if (state.phase === 'done' && dismissedDone) return null;

  const current = state.currentId ? getVersionById(state.currentId) : undefined;
  const last = state.lastReadyId ? getVersionById(state.lastReadyId) : undefined;

  let title = 'Preparando tus Biblias incluidas…';
  let detail = '';
  if (state.phase === 'checking') {
    detail = 'Revisando qué versiones ya están en tu teléfono…';
  } else if (state.phase === 'installing') {
    detail = current
      ? `${state.done} de ${state.total} listas · preparando ${current.shortName}…`
      : `${state.done} de ${state.total} listas…`;
    if (last) detail += ` · ${last.shortName} ✓ ${state.lastReadyCount.toLocaleString('es-MX')}`;
  } else if (state.phase === 'done') {
    title = 'Biblias incluidas listas ✓';
    detail = `Las ${state.total + 2} versiones están en tu teléfono, sin internet.`;
  } else if (state.phase === 'incomplete') {
    title = 'Algunas versiones aún no están listas';
    detail = `${state.done} de ${state.total} preparadas. Puedes seguir leyendo Tzotzil y RV1960.`;
    if (state.failedIds.length) {
      const names = state.failedIds
        .map((id) => getVersionById(id)?.shortName || id.toUpperCase())
        .join(', ');
      detail += ` Fallaron: ${names}.`;
    }
  }

  return (
    <View
      style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.border }]}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.row}>
        {state.phase === 'done' ? (
          <Text style={[styles.check, { color: colors.accent }]}>✓</Text>
        ) : state.phase === 'incomplete' ? (
          // 7.1.6: en «incomplete» el proceso YA terminó (con fallos
          // declarados); un spinner aquí se leía como «descargando
          // para siempre». Signo de aviso + botón Reintentar, sin giro.
          <Text style={[styles.check, { color: colors.system }]}>⚠</Text>
        ) : (
          <ActivityIndicator size="small" color={colors.system} />
        )}
        <View style={styles.texts}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {!!detail && (
            <Text style={[styles.detail, { color: colors.textMuted }]} numberOfLines={state.phase === 'incomplete' ? 3 : 2}>
              {detail}
            </Text>
          )}
        </View>
        {state.phase === 'incomplete' && (
          <TouchableOpacity
            style={[styles.retry, { backgroundColor: colors.accentSoft }]}
            onPress={() => versionManager.ensureBundledVersions().catch(() => {})}
            accessibilityRole="button"
            accessibilityLabel="Reintentar la preparación de versiones"
          >
            <Text style={[styles.retryText, { color: colors.system }]}>Reintentar</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 118,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 50,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  texts: { flex: 1 },
  title: { fontSize: 13, fontWeight: '700' },
  detail: { fontSize: 11, marginTop: 2, lineHeight: 15 },
  check: { fontSize: 18, fontWeight: 'bold', width: 20, textAlign: 'center' },
  retry: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  retryText: { fontSize: 12, fontWeight: '700' },
});
