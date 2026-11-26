import { useEffect, useRef } from 'react';
import type { Meeting, NotificationLog, NotificationPreferences } from '../types/agenda';
import {
  computeScheduledReminders,
  formatReminderNotificationText,
  markLocallySentKey,
} from '../utils/reminders';
import {
  showDeviceNotification,
  syncScheduledRemindersWithServiceWorker,
} from '../services/messagingService';

interface UseReminderMonitorProps {
  enabled: boolean;
  meetings: Meeting[];
  preferences: NotificationPreferences | null;
  logs: NotificationLog[];
  onInAppAlert: (title: string, body: string, meetingId: string) => void;
}

export function useReminderMonitor({
  enabled,
  meetings,
  preferences,
  logs,
  onInAppAlert,
}: UseReminderMonitorProps): void {
  const firedInMemoryRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!enabled) return;

    const handleSwDispatched = (event: MessageEvent) => {
      if (event.data?.type === 'LUCRE_REMINDER_DISPATCHED' && event.data?.idempotencyKey) {
        const key = String(event.data.idempotencyKey);
        firedInMemoryRef.current.add(key);
        markLocallySentKey(key);
      }
    };

    navigator.serviceWorker?.addEventListener('message', handleSwDispatched);
    return () => {
      navigator.serviceWorker?.removeEventListener('message', handleSwDispatched);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    const syncToServiceWorker = () => {
      const scheduled = computeScheduledReminders(meetings, preferences, logs, Date.now());
      const upcomingPayloads = scheduled
        .filter((item) => item.status === 'scheduled' || item.status === 'due')
        .slice(0, 30)
        .map((item) => {
          const { title, body } = formatReminderNotificationText(item.meeting, item.reminderType);
          return {
            idempotencyKey: item.idempotencyKey,
            meetingId: item.meeting.id,
            title,
            body,
            scheduledUtcMs: item.scheduledUtcMs,
          };
        });

      void syncScheduledRemindersWithServiceWorker(upcomingPayloads);
    };

    const checkDueReminders = async () => {
      const nowMs = Date.now();
      const scheduled = computeScheduledReminders(meetings, preferences, logs, nowMs);

      for (const item of scheduled) {
        if (item.status !== 'due') continue;
        if (firedInMemoryRef.current.has(item.idempotencyKey)) continue;

        const diffMs = nowMs - item.scheduledUtcMs;
        if (diffMs < 0 || diffMs > 3 * 60 * 1000) continue;

        firedInMemoryRef.current.add(item.idempotencyKey);
        markLocallySentKey(item.idempotencyKey);

        const { title, body } = formatReminderNotificationText(item.meeting, item.reminderType);
        onInAppAlert(title, body, item.meeting.id);

        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          await showDeviceNotification({
            title,
            body,
            meetingId: item.meeting.id,
            tag: item.idempotencyKey,
          });
        }
      }
    };

    syncToServiceWorker();
    void checkDueReminders();
    const interval = setInterval(() => {
      void checkDueReminders();
    }, 15000);

    return () => clearInterval(interval);
  }, [enabled, meetings, preferences, logs, onInAppAlert]);
}
