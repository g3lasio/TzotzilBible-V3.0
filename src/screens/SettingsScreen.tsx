import React, { useState, useEffect, useMemo } from 'react';
import {
  View, StyleSheet, ScrollView, Alert, TouchableOpacity,
  Linking, Share, Image, Switch, Platform,
} from 'react-native';
import { Text } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { NevinAIService } from '../services/NevinAIService';
import NotificationService from '../services/NotificationService';
import MainLayout from '../components/MainLayout';
import { FONTS, APP_VERSION } from '../config';
import { useTheme, ThemeName, FontSizeName, ThemeColors } from '../theme/ThemeContext';
import type { RootStackParamList } from '../types/navigation';
// El dominio tzotzilbible.app no se pudo verificar; se usa el correo de
// soporte real de la app (el mismo de Contacto y Soporte) y el dominio
// real del backend, bible.chyrris.com.
const FEEDBACK_EMAIL = 'gelasio@chyrris.com';
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

// Los colores de sección salen del tema activo: el acento validado de la
// paleta (los neones anteriores no pasan contraste sobre el fondo claro).

export default function SettingsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useTheme();
  const { colors } = theme;
  const styles = useMemo(() => createStyles(colors), [colors]);
  const COLORS = {
    // Secciones de sistema → cian (colors.system); NEVIN conserva el
    // verde de la casa (colors.accent): es su identidad en toda la app.
    reading: colors.system,
    nevin: colors.accent,
    notifications: colors.system,
    community: colors.system,
    danger: colors.danger,
  };
  const [nevinStyle, setNevinStyle] = useState<'devocional' | 'academico' | 'conversacional'>('devocional');
  const [dailyVerseEnabled, setDailyVerseEnabled] = useState(false);
  const [readingReminderEnabled, setReadingReminderEnabled] = useState(false);

  useEffect(() => {
    loadSettings();
    checkNotificationStatus();
    // Renueva la ventana de 14 días del versículo del día si está activo
    (async () => {
      try {
        const raw = await AsyncStorage.getItem('userSettings');
        if (raw && JSON.parse(raw).dailyVerseEnabled) {
          await NotificationService.scheduleDailyVerse(7, 0);
        }
      } catch (e) {}
    })();
  }, []);

  const loadSettings = async () => {
    try {
      const raw = await AsyncStorage.getItem('userSettings');
      if (raw) {
        const s = JSON.parse(raw);
        if (s.nevinStyle) setNevinStyle(s.nevinStyle);
        if (s.dailyVerseEnabled !== undefined) setDailyVerseEnabled(s.dailyVerseEnabled);
        if (s.readingReminderEnabled !== undefined) setReadingReminderEnabled(s.readingReminderEnabled);
      }
    } catch (e) { console.error('Error loading settings:', e); }
  };

  const checkNotificationStatus = async () => {
    try {
      const enabled = await NotificationService.areNotificationsEnabled();
      if (!enabled) { setDailyVerseEnabled(false); setReadingReminderEnabled(false); }
    } catch (e) {}
  };

  const saveSetting = async (key: string, value: any) => {
    try {
      const raw = await AsyncStorage.getItem('userSettings');
      const current = raw ? JSON.parse(raw) : {};
      await AsyncStorage.setItem('userSettings', JSON.stringify({ ...current, [key]: value }));
    } catch (e) { console.error('Error saving setting:', e); }
  };

  const handleNevinStyle = (style: 'devocional' | 'academico' | 'conversacional') => {
    setNevinStyle(style); saveSetting('nevinStyle', style);
  };

  const handleDailyVerseToggle = async (value: boolean) => {
    if (value) {
      try {
        const granted = await NotificationService.requestPermissions();
        if (!granted) { Alert.alert('Permisos requeridos', 'Activa las notificaciones en los ajustes del sistema.'); return; }
        // Programa notificaciones que SÍ contienen el versículo de cada día
        await NotificationService.scheduleDailyVerse(7, 0);
      } catch (e) {}
    } else { try { await NotificationService.cancelDailyVerse(); } catch (e) {} }
    setDailyVerseEnabled(value); saveSetting('dailyVerseEnabled', value);
  };

  const handleReadingReminderToggle = async (value: boolean) => {
    if (value) {
      try {
        const granted = await NotificationService.requestPermissions();
        if (!granted) { Alert.alert('Permisos requeridos', 'Activa las notificaciones en los ajustes del sistema.'); return; }
        // El recordatorio del plan es ahora el aviso nocturno (20:00),
        // solo si la lectura del día sigue pendiente.
        let scheduled = false;
        try {
          const ReadingPlanService = (await import('../services/ReadingPlanService')).default;
          await ReadingPlanService.loadPlans();
          if (await ReadingPlanService.hasActivePlan()) {
            await ReadingPlanService.updateReminderSettings(true, '20:00');
            scheduled = true;
          }
        } catch (e) {}
        if (!scheduled) {
          await NotificationService.schedulePlanEveningReminder(14, true);
        }
      } catch (e) {}
    } else {
      try {
        const ReadingPlanService = (await import('../services/ReadingPlanService')).default;
        await ReadingPlanService.loadPlans();
        if (await ReadingPlanService.hasActivePlan()) {
          await ReadingPlanService.updateReminderSettings(false, '20:00');
        } else {
          await NotificationService.cancelDailyReminder();
        }
      } catch (e) { try { await NotificationService.cancelDailyReminder(); } catch (_) {} }
    }
    setReadingReminderEnabled(value); saveSetting('readingReminderEnabled', value);
  };

  const handleClearHistory = () => {
    Alert.alert('Limpiar Historial de Nevin', '¿Estás seguro? Esto eliminará todas tus conversaciones con Nevin permanentemente.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Limpiar', style: 'destructive', onPress: async () => { await NevinAIService.clearChatHistory(); Alert.alert('✓ Listo', 'Historial eliminado correctamente.'); } },
    ]);
  };

  const handleSendFeedback = () => {
    // Canal dentro de la app: abre el correo del usuario dirigido a
    // Chyrris (mailto). Si el dispositivo no tiene correo configurado, no
    // es un callejón sin salida: se muestra la dirección para copiarla.
    const subject = encodeURIComponent(`Feedback — Tzotzil Bible v${APP_VERSION}`);
    const body = encodeURIComponent('\n\n---\nDispositivo: \nVersión: ' + APP_VERSION);
    Linking.openURL(`mailto:${FEEDBACK_EMAIL}?subject=${subject}&body=${body}`).catch(() => {
      Alert.alert(
        'Enviar Comentarios',
        `No se pudo abrir tu correo. Escríbenos a ${FEEDBACK_EMAIL} y cuéntanos cómo mejorar la app.`,
      );
    });
  };

  const handleShareApp = async () => {
    try { await Share.share({ message: '¡Descarga Tzotzil Bible! Una Biblia bilingüe en Tzotzil y Español con asistente AI. https://bible.chyrris.com', title: 'Tzotzil Bible' }); }
    catch (e) { console.error('Error sharing:', e); }
  };

  const SettingRow = ({ icon, iconColor, title, desc, onPress, right, titleColor }: {
    icon: string; iconColor: string; title: string; desc?: string;
    onPress?: () => void; right?: React.ReactNode; titleColor?: string;
  }) => (
    <TouchableOpacity style={styles.settingCard} onPress={onPress} activeOpacity={onPress ? 0.7 : 1} disabled={!onPress && !right}>
      <View style={styles.settingGradient}>
        <View style={styles.settingRow}>
          <View style={[styles.iconBadge, { backgroundColor: `${iconColor}18` }]}>
            <MaterialCommunityIcons name={icon as any} size={20} color={iconColor} />
          </View>
          <View style={styles.settingInfo}>
            <Text style={[styles.settingTitle, titleColor ? { color: titleColor } : {}]}>{title}</Text>
            {desc ? <Text style={styles.settingDesc}>{desc}</Text> : null}
          </View>
          {right ?? (onPress ? <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} /> : null)}
        </View>
      </View>
    </TouchableOpacity>
  );

  const NevinStyleSelector = () => {
    const options: { key: 'devocional' | 'academico' | 'conversacional'; label: string }[] = [
      { key: 'devocional', label: 'Devocional' },
      { key: 'academico', label: 'Académico' },
      { key: 'conversacional', label: 'Casual' },
    ];
    return (
      <View style={styles.settingCard}>
        <View style={styles.settingGradient}>
          <View style={styles.settingRow}>
            <View style={[styles.iconBadge, { backgroundColor: `${COLORS.nevin}18` }]}>
              <MaterialCommunityIcons name="creation" size={20} color={COLORS.nevin} />
            </View>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Estilo de Respuesta</Text>
              <Text style={styles.settingDesc}>Cómo responde Nevin AI</Text>
            </View>
          </View>
          <View style={styles.styleChips}>
            {options.map(opt => (
              <TouchableOpacity key={opt.key} style={[styles.styleChip, nevinStyle === opt.key && { borderColor: COLORS.nevin, backgroundColor: `${COLORS.nevin}18` }]} onPress={() => handleNevinStyle(opt.key)}>
                <Text style={[styles.styleChipText, nevinStyle === opt.key && { color: COLORS.nevin }]}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    );
  };

  return (
    <MainLayout title="Ajustes">
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: COLORS.reading, textShadowColor: COLORS.reading }]}>APARIENCIA Y LECTURA</Text>
          {/* Tema (Fase 2): claro / oscuro / sepia — papel cálido y tinta */}
          <View style={styles.settingCard}>
            <View style={styles.settingGradient}>
              <View style={styles.settingRow}>
                <View style={[styles.iconBadge, { backgroundColor: `${COLORS.reading}18` }]}>
                  <MaterialCommunityIcons name="palette-outline" size={20} color={COLORS.reading} />
                </View>
                <View style={styles.settingInfo}>
                  <Text style={styles.settingTitle}>Tema</Text>
                  <Text style={styles.settingDesc}>Papel cálido y tinta, sin neón</Text>
                </View>
              </View>
              <View style={styles.styleChips}>
                {([
                  { key: 'claro', label: 'Claro' },
                  { key: 'oscuro', label: 'Oscuro' },
                  { key: 'sepia', label: 'Sepia' },
                ] as { key: ThemeName; label: string }[]).map(opt => (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.styleChip, theme.themeName === opt.key && { borderColor: COLORS.reading, backgroundColor: `${COLORS.reading}18` }]}
                    onPress={() => theme.setThemeName(opt.key)}
                  >
                    <Text style={[styles.styleChipText, theme.themeName === opt.key && { color: COLORS.reading }]}>{opt.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
          {/* Tamaño de letra global S–XXXL (Fase 2 + lectura cómoda) */}
          <View style={styles.settingCard}>
            <View style={styles.settingGradient}>
              <View style={styles.settingRow}>
                <View style={[styles.iconBadge, { backgroundColor: `${COLORS.reading}18` }]}>
                  <MaterialCommunityIcons name="format-size" size={20} color={COLORS.reading} />
                </View>
                <View style={styles.settingInfo}>
                  <Text style={styles.settingTitle}>Tamaño de letra</Text>
                  <Text style={styles.settingDesc}>Para leer los versículos</Text>
                </View>
              </View>
              {/* Los 6 botones van DEBAJO de la fila título/desc (mismo
                  patrón que el selector de Tema): dentro de la fila
                  compartían el ancho y el título se quebraba. */}
              <View style={styles.fontSizeControlRow}>
                {(['S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as FontSizeName[]).map((size, i) => (
                  <TouchableOpacity
                    key={size}
                    style={[styles.fontButton, theme.fontSizeName === size && styles.fontButtonActive]}
                    onPress={() => theme.setFontSizeName(size)}
                  >
                    <Text style={[styles.fontButtonText, { fontSize: 9 + i * 2.5 }, theme.fontSizeName === size && styles.fontButtonTextActive]}>A</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: COLORS.nevin, textShadowColor: COLORS.nevin }]}>NEVIN AI</Text>
          <NevinStyleSelector />
          <SettingRow icon="delete-outline" iconColor={COLORS.danger} title="Limpiar Historial" desc="Eliminar todas las conversaciones con Nevin" onPress={handleClearHistory} titleColor={COLORS.danger} />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: COLORS.notifications, textShadowColor: COLORS.notifications }]}>NOTIFICACIONES</Text>
          <SettingRow icon="weather-sunset-up" iconColor={COLORS.notifications} title="MAYORDOMO · Devocional del día" desc="Cada mañana a las 7:00 AM: el tema y el versículo de tu devocional"
            right={<Switch value={dailyVerseEnabled} onValueChange={handleDailyVerseToggle} trackColor={{ false: colors.surfaceAlt, true: colors.systemSoft }} thumbColor={dailyVerseEnabled ? COLORS.notifications : colors.textMuted} />} />
          <SettingRow icon="book-clock-outline" iconColor={COLORS.notifications} title="Recordatorio del Plan" desc="Aviso a las 8:00 PM, solo si la lectura del día sigue pendiente"
            right={<Switch value={readingReminderEnabled} onValueChange={handleReadingReminderToggle} trackColor={{ false: colors.surfaceAlt, true: colors.systemSoft }} thumbColor={readingReminderEnabled ? COLORS.notifications : colors.textMuted} />} />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: COLORS.community, textShadowColor: COLORS.community }]}>COMUNIDAD</Text>
          <SettingRow icon="message-text-outline" iconColor={COLORS.community} title="Enviar Comentarios" desc="Ayúdanos a mejorar la app" onPress={handleSendFeedback} />
          <SettingRow icon="share-variant-outline" iconColor={COLORS.community} title="Compartir App" desc="Recomienda Tzotzil Bible" onPress={handleShareApp} />
          <SettingRow icon="information-outline" iconColor={COLORS.community} title="Acerca de Nosotros" desc="Conoce más sobre la app" onPress={() => navigation.navigate('About')} />
          <SettingRow icon="headset" iconColor={COLORS.community} title="Contacto y Soporte" desc="Obtén ayuda o envía sugerencias" onPress={() => navigation.navigate('ContactSupport')} />
        </View>

        <View style={styles.legalSection}>
          <TouchableOpacity onPress={() => Linking.openURL('https://bible.chyrris.com/privacy')}><Text style={styles.legalLink}>Política de Privacidad</Text></TouchableOpacity>
          <Text style={styles.legalDot}>·</Text>
          <TouchableOpacity onPress={() => Linking.openURL('https://bible.chyrris.com/terms')}><Text style={styles.legalLink}>Términos de Servicio</Text></TouchableOpacity>
          <Text style={styles.legalDot}>·</Text>
          <TouchableOpacity onPress={() => Linking.openURL('https://bible.chyrris.com/legal-disclaimer')}><Text style={styles.legalLink}>Aviso Legal</Text></TouchableOpacity>
        </View>

        <View style={styles.infoContainer}>
          <View style={styles.logoContainer}>
            <Image source={require('../../assets/icon.png')} style={styles.appLogo} resizeMode="contain" />
          </View>
          <Text style={styles.appName}>Tzotzil Bible</Text>
          <Text style={styles.versionText}>Versión {APP_VERSION}</Text>
          <View style={styles.missionVerse}>
            <MaterialCommunityIcons name="feather" size={12} color={colors.system} style={{ marginBottom: 8 }} />
            <Text style={styles.missionVerseText}>
              “Vienen días”, afirma el Señor y Dios,{'\n'}
              “en que enviaré hambre al país;{'\n'}
              no será hambre de pan ni sed de agua,{'\n'}
              sino hambre de oír las palabras del Señor.”
            </Text>
            <Text style={styles.missionVerseRef}>Amós 8:11</Text>
          </View>
          <Text style={styles.infoNote}>La Biblia funciona sin internet.{'\n'}Nevin AI requiere conexión.</Text>
          {/* Pie de marca: logo oficial de Chyrris Technologies
              (assets/branding/chyrris-logo.png, entregado por el dueño
              dic-2026). El logo trae fondo blanco: va sobre tarjeta clara
              fija para que se lea igual en tema claro y oscuro. */}
          <View style={styles.brandCard}>
            <Image source={require('../../assets/branding/chyrris-logo.png')} style={styles.brandLogo} resizeMode="contain" />
          </View>
          <Text style={styles.copyright}>Powered by Chyrris Technologies LLC</Text>
          <Text style={styles.copyright}>© 2026 Chyrris Technologies LLC</Text>
        </View>

      </ScrollView>
    </MainLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { flex: 1, padding: 16 },
  section: { marginBottom: 28 },
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 12, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 4 },
  settingCard: { borderRadius: 14, overflow: 'hidden', marginBottom: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  settingGradient: { padding: 14 },
  settingRow: { flexDirection: 'row', alignItems: 'center' },
  iconBadge: { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 14, flexShrink: 0 },
  settingInfo: { flex: 1 },
  settingTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  settingDesc: { fontSize: 12, color: colors.textMuted, marginTop: 2, lineHeight: 16 },
  fontSizeControlRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  fontButton: { width: 34, height: 34, borderRadius: 8, backgroundColor: colors.systemSoft, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  fontButtonActive: { backgroundColor: colors.systemSoft, borderColor: colors.system },
  fontButtonText: { color: colors.textMuted, fontWeight: '700' },
  fontButtonTextActive: { color: colors.system },
  styleChips: { flexDirection: 'row', gap: 8, marginTop: 10, paddingLeft: 52 },
  styleChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt },
  styleChipText: { fontSize: 12, color: colors.textMuted, fontWeight: '500' },
  legalSection: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 28, paddingHorizontal: 8 },
  legalLink: { fontSize: 11, color: colors.textMuted, textDecorationLine: 'underline' },
  legalDot: { fontSize: 11, color: colors.textMuted },
  infoContainer: { alignItems: 'center', marginBottom: 48, paddingHorizontal: 24 },
  logoContainer: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.systemSoft, justifyContent: 'center', alignItems: 'center', marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  appLogo: { width: 56, height: 56 },
  appName: { fontSize: 22, fontFamily: FONTS.bold, color: colors.system, marginBottom: 4, letterSpacing: 1, textShadowColor: colors.system, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8 },
  versionText: { fontSize: 13, color: colors.textMuted, marginBottom: 20 },
  missionVerse: { alignItems: 'flex-start', borderLeftWidth: 2, borderLeftColor: colors.system, paddingLeft: 14, marginBottom: 20, alignSelf: 'stretch' },
  missionVerseText: { fontSize: 12, fontStyle: 'italic', color: colors.text, lineHeight: 19, textAlign: 'left' },
  missionVerseRef: { fontSize: 11, color: colors.system, marginTop: 6, alignSelf: 'flex-end', letterSpacing: 0.5 },
  infoNote: { fontSize: 12, color: colors.textMuted, textAlign: 'center', lineHeight: 18, marginBottom: 14 },
  brandCard: { backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  brandLogo: { width: 210, height: 68 },
  copyright: { fontSize: 11, color: colors.textMuted, fontFamily: FONTS.regular },
});
