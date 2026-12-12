import React, { useMemo } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Linking, Alert } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import MainLayout from '../components/MainLayout';
import { FONTS } from '../config';
import { useTheme, ThemeColors } from '../theme/ThemeContext';

const SUPPORT_EMAIL = 'gelasio@chyrris.com';
const FEEDBACK_EMAIL = 'gelasio@chyrris.com';
const PRIVACY_EMAIL = 'gelasio@chyrris.com';
const WEBSITE = 'https://bible.chyrris.com';
const APP_VERSION = '2.1.0';

export default function ContactSupportScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const handleEmail = (email: string, subject: string) => {
    const encodedSubject = encodeURIComponent(subject);
    const body = encodeURIComponent(`\n\n---\nVersión de la App: ${APP_VERSION}\nDispositivo: `);
    Linking.openURL(`mailto:${email}?subject=${encodedSubject}&body=${body}`).catch(() => {
      Alert.alert('Error', 'No se pudo abrir la aplicación de correo.');
    });
  };

  const handleWebsite = () => {
    Linking.openURL(WEBSITE).catch(() => {
      Alert.alert('Error', 'No se pudo abrir el navegador.');
    });
  };

  const cards = [
    {
      icon: 'wrench-outline',
      title: 'Soporte Técnico',
      description: 'Problemas con la app, errores, fallos o comportamiento inesperado',
      email: SUPPORT_EMAIL,
      subject: 'Soporte Técnico - Tzotzil Bible',
    },
    {
      icon: 'lightbulb-outline',
      title: 'Sugerencias y Mejoras',
      description: 'Ideas para nuevas funciones, mejoras de diseño o usabilidad',
      email: FEEDBACK_EMAIL,
      subject: 'Sugerencia - Tzotzil Bible',
    },
    {
      icon: 'flag-outline',
      title: 'Reportar Contenido de IA',
      description: 'Respuestas incorrectas, inapropiadas o preocupantes de Nevin',
      email: FEEDBACK_EMAIL,
      subject: 'Reporte de Contenido IA - Tzotzil Bible',
    },
    {
      icon: 'shield-lock-outline',
      title: 'Privacidad y Datos',
      description: 'Consultas sobre manejo de datos, eliminación o derechos de privacidad',
      email: PRIVACY_EMAIL,
      subject: 'Consulta de Privacidad - Tzotzil Bible',
    },
  ];

  return (
    <MainLayout title="Contacto y Soporte" showBackButton>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>

        <View style={styles.headerSection}>
          <View style={styles.iconContainer}>
            <MaterialCommunityIcons name="headset" size={40} color={colors.accent} />
          </View>
          <Text style={styles.headerTitle}>Estamos aquí para ayudarte</Text>
          <Text style={styles.headerSubtitle}>
            Elige la opción que mejor se adapte a tu consulta
          </Text>
        </View>

        {cards.map((card) => (
          <TouchableOpacity
            key={card.title}
            style={styles.contactCard}
            onPress={() => handleEmail(card.email, card.subject)}
            activeOpacity={0.8}
          >
            <View style={styles.cardBody}>
              <View style={styles.cardHeader}>
                <View style={styles.iconBox}>
                  <MaterialCommunityIcons name={card.icon as any} size={28} color={colors.accent} />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>{card.title}</Text>
                  <Text style={styles.cardDescription}>{card.description}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={24} color={colors.accent} />
              </View>
              <View style={styles.emailRow}>
                <MaterialCommunityIcons name="email-outline" size={16} color={colors.textMuted} />
                <Text style={styles.emailText}>{card.email}</Text>
              </View>
            </View>
          </TouchableOpacity>
        ))}

        <View style={styles.infoSection}>
          <View style={styles.cardBody}>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="clock-outline" size={22} color={colors.accent} />
              <Text style={styles.sectionTitle}>Tiempo de Respuesta</Text>
            </View>
            <Text style={styles.infoText}>
              Nos esforzamos por responder todas las consultas en un plazo de 48-72 horas hábiles. Para asuntos urgentes de seguridad o privacidad, priorizamos la respuesta.
            </Text>
          </View>
        </View>

        <View style={styles.infoSection}>
          <View style={styles.cardBody}>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="frequently-asked-questions" size={22} color={colors.accent} />
              <Text style={styles.sectionTitle}>Antes de Contactar</Text>
            </View>
            <Text style={styles.infoText}>
              Para ayudarte mejor, incluye en tu mensaje:{'\n\n'}
              • Descripción clara del problema o sugerencia{'\n'}
              • Pasos para reproducir el error (si aplica){'\n'}
              • Versión de la app y sistema operativo{'\n'}
              • Capturas de pantalla si es posible
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.websiteCard}
          onPress={handleWebsite}
          activeOpacity={0.8}
        >
          <View style={styles.websiteBody}>
            <MaterialCommunityIcons name="web" size={24} color={colors.accent} />
            <Text style={styles.websiteText}>Visita nuestra web</Text>
            <Text style={styles.websiteUrl}>{WEBSITE}</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.footerSection}>
          <View style={styles.footerDivider} />
          <Text style={styles.footerText}>Versión {APP_VERSION}</Text>
          <Text style={styles.footerSubtext}>Tu opinión nos ayuda a mejorar</Text>
        </View>

      </ScrollView>
    </MainLayout>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 28,
    paddingTop: 8,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: colors.border,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
    fontFamily: FONTS.bold,
  },
  headerSubtitle: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
  },
  contactCard: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardBody: {
    padding: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardInfo: {
    flex: 1,
    marginLeft: 14,
    marginRight: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  cardDescription: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 18,
  },
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  emailText: {
    fontSize: 13,
    color: colors.textMuted,
    marginLeft: 8,
  },
  infoSection: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginLeft: 10,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 22,
    color: colors.textMuted,
  },
  websiteCard: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 6,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  websiteBody: {
    padding: 20,
    alignItems: 'center',
  },
  websiteText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginTop: 10,
  },
  websiteUrl: {
    fontSize: 13,
    color: colors.accent,
    marginTop: 4,
  },
  footerSection: {
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 40,
    paddingVertical: 24,
  },
  footerDivider: {
    width: 40,
    height: 2,
    backgroundColor: colors.accent,
    marginBottom: 16,
    borderRadius: 1,
  },
  footerText: {
    fontSize: 14,
    color: colors.accent,
    fontWeight: '600',
  },
  footerSubtext: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 6,
    fontStyle: 'italic',
  },
});
