import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { logger } from 'firebase-functions';

const OWNER_EMAIL = process.env.OWNER_EMAIL || 'ativadordamente7@gmail.com';
const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || '(default)';
const TIMEZONE = 'America/Sao_Paulo';

const app = initializeApp();
const db =
  FIRESTORE_DATABASE_ID && FIRESTORE_DATABASE_ID !== '(default)'
    ? getFirestore(app, FIRESTORE_DATABASE_ID)
    : getFirestore(app);
const messaging = getMessaging(app);

type ReminderType = '24h' | '1h' | '30m' | '15m' | '5m' | 'atTime';

interface MeetingDoc {
  id: string;
  userId: string;
  contactName: string;
  companyName: string;
  phone: string;
  email: string;
  meetingDate: string; // YYYY-MM-DD
  startTime: string;   // HH:mm
  endTime: string;     // HH:mm
  meetingType: string;
  meetingLink: string;
  notes: string;
  status: string;
  scheduleVersion: number;
}

interface PreferencesDoc {
  userId: string;
  reminder24h: boolean;
  reminder1h: boolean;
  reminder30m: boolean;
  reminder15m: boolean;
  reminder5m: boolean;
  reminderAtTime: boolean;
}

interface DeviceDoc {
  id: string;
  userId: string;
  token: string;
  deviceName: string;
  platform: string;
  isActive: boolean;
}

const REMINDER_CONFIG: Array<{
  type: ReminderType;
  prefKey: keyof Omit<PreferencesDoc, 'userId'>;
  offsetMinutes: number;
  label: string;
}> = [
  { type: '24h', prefKey: 'reminder24h', offsetMinutes: 24 * 60, label: 'em 24 horas' },
  { type: '1h', prefKey: 'reminder1h', offsetMinutes: 60, label: 'em 1 hora' },
  { type: '30m', prefKey: 'reminder30m', offsetMinutes: 30, label: 'em 30 minutos' },
  { type: '15m', prefKey: 'reminder15m', offsetMinutes: 15, label: 'em 15 minutos' },
  { type: '5m', prefKey: 'reminder5m', offsetMinutes: 5, label: 'em 5 minutos' },
  { type: 'atTime', prefKey: 'reminderAtTime', offsetMinutes: 0, label: 'agora' },
];

/**
 * Converts a Sao Paulo local date (YYYY-MM-DD) and time (HH:mm) to a UTC Date object.
 */
function saoPauloDateTimeToUtc(dateStr: string, timeStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);

  // Start with UTC guess and adjust by actual America/Sao_Paulo offset
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const spParts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(utcGuess);

  const getPart = (type: string) => Number(spParts.find((p) => p.type === type)?.value || 0);
  const spAsUtc = Date.UTC(
    getPart('year'),
    getPart('month') - 1,
    getPart('day'),
    getPart('hour') === 24 ? 0 : getPart('hour'),
    getPart('minute'),
    0
  );

  const offsetMs = spAsUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs);
}

function getSaoPauloDateString(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

function buildReminderMessage(meeting: MeetingDoc, reminderType: ReminderType, label: string): { title: string; body: string } {
  const title = 'LUCRE CODE — Lembrete de reunião';
  const companySuffix = meeting.companyName ? ` (${meeting.companyName})` : '';
  if (reminderType === 'atTime') {
    return {
      title,
      body: `Sua reunião com ${meeting.contactName}${companySuffix} começa agora às ${meeting.startTime}.`,
    };
  }
  return {
    title,
    body: `Você tem uma reunião com ${meeting.contactName}${companySuffix} ${label} (${meeting.startTime}).`,
  };
}

async function dispatchToDevices(
  userId: string,
  title: string,
  body: string,
  data: Record<string, string>
): Promise<{
  deliveryStatus: 'sent_to_fcm' | 'partial_failure' | 'failed' | 'no_active_devices';
  successCount: number;
  failureCount: number;
  errorSummary: string;
}> {
  const devicesSnap = await db
    .collection('notificationDevices')
    .where('userId', '==', userId)
    .where('isActive', '==', true)
    .get();

  if (devicesSnap.empty) {
    return {
      deliveryStatus: 'no_active_devices',
      successCount: 0,
      failureCount: 0,
      errorSummary: 'Nenhum dispositivo ativo registrado para este usuário.',
    };
  }

  const devices = devicesSnap.docs.map((docSnap) => ({
    ref: docSnap.ref,
    ...(docSnap.data() as DeviceDoc),
  }));

  const tokens = devices.map((d) => d.token);
  const response = await messaging.sendEachForMulticast({
    tokens,
    notification: { title, body },
    data: {
      ...data,
      title,
      body,
    },
    webpush: {
      headers: {
        Urgency: 'high',
      },
      notification: {
        title,
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        requireInteraction: true,
      },
      fcmOptions: {
        link: data.meetingId ? `/?meetingId=${encodeURIComponent(data.meetingId)}` : '/',
      },
    },
  });

  const errors: string[] = [];
  const batch = db.batch();
  let hasDeactivations = false;

  response.responses.forEach((res, idx) => {
    if (!res.success && res.error) {
      const code = res.error.code || 'unknown';
      errors.push(code);
      if (
        code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
      ) {
        batch.update(devices[idx].ref, {
          isActive: false,
          updatedAt: FieldValue.serverTimestamp(),
        });
        hasDeactivations = true;
      }
    }
  });

  if (hasDeactivations) {
    await batch.commit();
  }

  let deliveryStatus: 'sent_to_fcm' | 'partial_failure' | 'failed' = 'sent_to_fcm';
  if (response.successCount === 0 && response.failureCount > 0) {
    deliveryStatus = 'failed';
  } else if (response.successCount > 0 && response.failureCount > 0) {
    deliveryStatus = 'partial_failure';
  }

  return {
    deliveryStatus,
    successCount: response.successCount,
    failureCount: response.failureCount,
    errorSummary: errors.slice(0, 5).join(', ').slice(0, 500),
  };
}

/**
 * Cloud Scheduler (runs every 1 minute) — Processes due meeting reminders idempotently.
 */
export const processMeetingReminders = onSchedule(
  {
    schedule: 'every 1 minutes',
    timeZone: TIMEZONE,
    region: 'southamerica-east1',
    retryCount: 1,
  },
  async () => {
    const now = new Date();
    const minDate = getSaoPauloDateString(new Date(now.getTime() - 24 * 60 * 60 * 1000));
    const maxDate = getSaoPauloDateString(new Date(now.getTime() + 48 * 60 * 60 * 1000));

    const meetingsSnap = await db
      .collection('meetings')
      .where('status', 'in', ['Agendada', 'Reagendada'])
      .where('meetingDate', '>=', minDate)
      .where('meetingDate', '<=', maxDate)
      .get();

    if (meetingsSnap.empty) {
      return;
    }

    const prefsCache = new Map<string, PreferencesDoc>();
    const RECOVERY_WINDOW_MS = 3 * 60 * 1000; // 3-minute tolerance window

    for (const docSnap of meetingsSnap.docs) {
      const meeting = docSnap.data() as MeetingDoc;
      const meetingStartUtc = saoPauloDateTimeToUtc(meeting.meetingDate, meeting.startTime);

      let prefs = prefsCache.get(meeting.userId);
      if (!prefs) {
        const prefDoc = await db.collection('notificationPreferences').doc(meeting.userId).get();
        prefs = prefDoc.exists
          ? (prefDoc.data() as PreferencesDoc)
          : {
              userId: meeting.userId,
              reminder24h: true,
              reminder1h: true,
              reminder30m: true,
              reminder15m: true,
              reminder5m: true,
              reminderAtTime: true,
            };
        prefsCache.set(meeting.userId, prefs);
      }

      for (const cfg of REMINDER_CONFIG) {
        if (!prefs[cfg.prefKey]) {
          continue;
        }

        const scheduledUtc = new Date(meetingStartUtc.getTime() - cfg.offsetMinutes * 60 * 1000);
        const diffMs = now.getTime() - scheduledUtc.getTime();

        if (diffMs < 0 || diffMs > RECOVERY_WINDOW_MS) {
          continue;
        }

        const version = meeting.scheduleVersion || 1;
        const idempotencyKey = `${meeting.id}_v${version}_${cfg.type}_${meeting.meetingDate}_${meeting.startTime.replace(':', '')}`;
        const logRef = db.collection('notificationLogs').doc(idempotencyKey);

        // Atomic transaction prevents concurrent duplicate dispatches
        const shouldSend = await db.runTransaction(async (tx) => {
          const existingLog = await tx.get(logRef);
          if (existingLog.exists) {
            return false;
          }
          tx.set(logRef, {
            id: idempotencyKey,
            userId: meeting.userId,
            meetingId: meeting.id,
            reminderType: cfg.type,
            scheduleVersion: version,
            scheduledAt: Timestamp.fromDate(scheduledUtc),
            sentAt: FieldValue.serverTimestamp(),
            deliveryStatus: 'sent_to_fcm',
            idempotencyKey,
            successCount: 0,
            failureCount: 0,
            errorSummary: '',
          });
          return true;
        });

        if (!shouldSend) {
          continue;
        }

        try {
          const { title, body } = buildReminderMessage(meeting, cfg.type, cfg.label);
          const result = await dispatchToDevices(meeting.userId, title, body, {
            meetingId: meeting.id,
            reminderType: cfg.type,
            idempotencyKey,
          });

          await logRef.update({
            deliveryStatus: result.deliveryStatus,
            successCount: result.successCount,
            failureCount: result.failureCount,
            errorSummary: result.errorSummary,
            sentAt: FieldValue.serverTimestamp(),
          });
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          logger.error('Failed dispatching reminder', { idempotencyKey, errMsg });
          await logRef.update({
            deliveryStatus: 'failed',
            failureCount: 1,
            errorSummary: errMsg.slice(0, 500),
          });
        }
      }
    }
  }
);

/**
 * Audit trigger when a meeting is cancelled or rescheduled.
 */
export const onMeetingUpdated = onDocumentUpdated(
  {
    document: 'meetings/{meetingId}',
    database: FIRESTORE_DATABASE_ID,
    region: 'southamerica-east1',
  },
  async (event) => {
    const before = event.data?.before.data() as MeetingDoc | undefined;
    const after = event.data?.after.data() as MeetingDoc | undefined;
    if (!before || !after) return;

    if (
      before.status !== after.status &&
      (after.status === 'Cancelada' || after.status === 'Não compareceu')
    ) {
      logger.info('Meeting cancelled/no-show; pending reminders naturally suppressed.', {
        meetingId: after.id,
        status: after.status,
      });
    } else if (before.scheduleVersion !== after.scheduleVersion) {
      logger.info('Meeting rescheduled; previous scheduleVersion reminders invalidated.', {
        meetingId: after.id,
        oldVersion: before.scheduleVersion,
        newVersion: after.scheduleVersion,
      });
    }
  }
);

/**
 * Callable function to send a real test Web Push notification to all active owner devices.
 */
export const sendTestNotification = onCall(
  {
    region: 'southamerica-east1',
    cors: true,
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Autenticação obrigatória.');
    }
    if (!request.auth.token.email_verified || request.auth.token.email !== OWNER_EMAIL) {
      throw new HttpsError('permission-denied', 'Acesso exclusivo ao proprietário autorizado.');
    }

    const userId = request.auth.uid;
    const nowId = `test_${userId}_${Date.now()}`;
    const result = await dispatchToDevices(
      userId,
      'LUCRE CODE — Notificação de teste',
      'Conexão Web Push verificada com sucesso. Seus lembretes automáticos estão ativos.',
      {
        meetingId: '',
        reminderType: 'test',
        idempotencyKey: nowId,
      }
    );

    await db.collection('notificationLogs').doc(nowId).set({
      id: nowId,
      userId,
      meetingId: 'test',
      reminderType: 'test',
      scheduleVersion: 1,
      scheduledAt: FieldValue.serverTimestamp(),
      sentAt: FieldValue.serverTimestamp(),
      deliveryStatus: result.deliveryStatus,
      idempotencyKey: nowId,
      successCount: result.successCount,
      failureCount: result.failureCount,
      errorSummary: result.errorSummary,
    });

    return result;
  }
);
