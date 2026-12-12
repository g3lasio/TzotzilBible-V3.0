import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { BibleService } from './BibleService';
import DevocionalService, { localTodayISO } from './DevocionalService';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

class NotificationService {
  /**
   * Request notification permissions
   */
  async requestPermissions(): Promise<boolean> {
    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.warn('Notification permission not granted');
        return false;
      }

      // For Android, create notification channel
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('reading-plan', {
          name: 'Plan de Lectura',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#00f3ff',
        });
      }

      return true;
    } catch (error) {
      console.error('Error requesting notification permissions:', error);
      return false;
    }
  }

  /**
   * Recordatorio del Año Bíblico — NUEVO COMPORTAMIENTO (MAYORDOMO):
   * ya no compite en la mañana. Es un aviso NOCTURNO (20:00) programado
   * día por día, SOLO para los días cuya lectura sigue pendiente. El
   * llamador (ReadingPlanService) dice si la lectura de hoy está
   * pendiente; al completar el día, el aviso de esa noche se cancela
   * (cancelPlanReminderForDate) y la serie se renueva al abrir la app.
   *
   * Se conserva la firma histórica (hour, minute) por compatibilidad,
   * pero la hora efectiva del aviso es siempre las 20:00.
   */
  async scheduleDailyReminder(_hour?: number, _minute?: number): Promise<string | null> {
    await this.schedulePlanEveningReminder(14, true);
    return null;
  }

  /**
   * Programa los avisos nocturnos del plan para los próximos `days` días
   * (20:00 hora local). El de HOY solo se programa si `todayPending`.
   */
  async schedulePlanEveningReminder(days: number = 14, todayPending: boolean = true): Promise<void> {
    try {
      await this.cancelDailyReminder();

      const hasPermission = await this.requestPermissions();
      if (!hasPermission) {
        throw new Error('Notification permission not granted');
      }

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('reading-plan', {
          name: 'Plan de Lectura',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#00f3ff',
        });
      }

      const now = new Date();
      for (let i = 0; i < days; i++) {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 20, 0, 0, 0);
        if (date.getTime() <= now.getTime()) continue; // las 20:00 de hoy ya pasaron
        if (i === 0 && !todayPending) continue; // hoy ya se leyó: sin aviso
        const fecha = localTodayISO(date);
        await Notifications.scheduleNotificationAsync({
          content: {
            title: '📖 Tu lectura del Año Bíblico sigue pendiente',
            body: 'Aún tienes la lectura de hoy por hacer. Unos minutos antes de cerrar el día mantienen viva tu racha.',
            sound: true,
            priority: Notifications.AndroidNotificationPriority.HIGH,
            data: { type: 'reading_plan_reminder', fecha },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date,
          },
        });
      }
      console.log(`Plan evening reminders scheduled for ${days} days`);
    } catch (error) {
      console.error('Error scheduling plan evening reminder:', error);
    }
  }

  /** Cancela el aviso nocturno del plan de una fecha concreta (YYYY-MM-DD). */
  async cancelPlanReminderForDate(fecha: string): Promise<void> {
    try {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      for (const notification of scheduled) {
        if (
          notification.content.data?.type === 'reading_plan_reminder' &&
          notification.content.data?.fecha === fecha
        ) {
          await Notifications.cancelScheduledNotificationAsync(notification.identifier);
        }
      }
    } catch (error) {
      console.error('Error cancelling plan reminder for date:', error);
    }
  }

  /**
   * Programa la notificación de las 7:00 AM — ahora es la de MAYORDOMO:
   * lleva el TEMA y el VERSÍCULO de la tarjeta de cada fecha, servidos
   * por el backend (o la caché del mes). Al tocarla se abre la tarjeta
   * (data.fecha). Si una fecha no tiene tarjeta (fuera del año del
   * devocional o sin datos), cae al versículo sembrado por fecha de
   * BibleService.getDailyPromise, como antes.
   *
   * El tipo de datos se mantiene «daily_verse» para que las
   * cancelaciones existentes sigan encontrando estas notificaciones.
   * Se programan los próximos `days` días como disparos únicos con su
   * propio contenido; la app los renueva al abrir Ajustes.
   */
  async scheduleDailyVerse(hour: number, minute: number, days: number = 14): Promise<void> {
    try {
      await this.cancelDailyVerse();

      const hasPermission = await this.requestPermissions();
      if (!hasPermission) {
        throw new Error('Notification permission not granted');
      }

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('daily-verse', {
          name: 'MAYORDOMO · Devocional del día',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#00f3ff',
        });
      }

      const now = new Date();
      for (let i = 0; i < days; i++) {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour, minute, 0, 0);
        if (date.getTime() <= now.getTime()) continue; // esa hora ya pasó hoy
        const fecha = localTodayISO(date);
        const card = await DevocionalService.getCard(fecha).catch(() => null);
        let body: string;
        if (card) {
          const verse = card.versiculo_texto.length > 130
            ? `${card.versiculo_texto.slice(0, 130).trimEnd()}…`
            : card.versiculo_texto;
          body = `${card.semana_tema} — «${verse}» ${card.versiculo_referencia}`;
        } else {
          const verse = await BibleService.getDailyPromise(date);
          body = verse.reference ? `${verse.text} — ${verse.reference}` : verse.text;
        }
        await Notifications.scheduleNotificationAsync({
          content: {
            title: '🌅 MAYORDOMO · Tu devocional de hoy',
            body,
            sound: true,
            priority: Notifications.AndroidNotificationPriority.HIGH,
            data: { type: 'daily_verse', fecha },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date,
          },
        });
      }
      console.log(`MAYORDOMO morning notifications scheduled for ${days} days`);
    } catch (error) {
      console.error('Error scheduling MAYORDOMO notifications:', error);
    }
  }

  /**
   * Cancel only the daily-verse notifications
   */
  async cancelDailyVerse(): Promise<void> {
    try {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      for (const notification of scheduled) {
        if (notification.content.data?.type === 'daily_verse') {
          await Notifications.cancelScheduledNotificationAsync(notification.identifier);
        }
      }
    } catch (error) {
      console.error('Error cancelling daily verse:', error);
    }
  }

  /**
   * Cancel daily reading reminder specifically
   */
  async cancelDailyReminder(): Promise<void> {
    try {
      // Get all scheduled notifications
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      
      // Find and cancel reading plan reminders
      for (const notification of scheduled) {
        if (notification.content.data?.type === 'reading_plan_reminder') {
          await Notifications.cancelScheduledNotificationAsync(notification.identifier);
          console.log('Daily reminder cancelled:', notification.identifier);
        }
      }
    } catch (error) {
      console.error('Error cancelling daily reminder:', error);
    }
  }

  /**
   * Cancel all scheduled reminders
   */
  async cancelAllReminders(): Promise<void> {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      console.log('All reminders cancelled');
    } catch (error) {
      console.error('Error cancelling reminders:', error);
    }
  }

  /**
   * Check if notifications are enabled
   */
  async areNotificationsEnabled(): Promise<boolean> {
    try {
      const { status } = await Notifications.getPermissionsAsync();
      return status === 'granted';
    } catch (error) {
      console.error('Error checking notification status:', error);
      return false;
    }
  }

  /**
   * Send immediate test notification
   */
  async sendTestNotification(): Promise<void> {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '✅ Recordatorio Configurado',
          body: 'Recibirás una notificación diaria a la hora seleccionada',
          sound: true,
        },
        trigger: null, // Send immediately
      });
    } catch (error) {
      console.error('Error sending test notification:', error);
    }
  }
}

export default new NotificationService();
