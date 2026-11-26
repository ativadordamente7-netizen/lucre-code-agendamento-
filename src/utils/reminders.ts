import { SAO_PAULO_TZ, type Meeting, type NotificationLog, type NotificationPreferences } from '../types/agenda';
import { getNowInSaoPaulo, saoPauloToUtcDate } from './dateTime';

export type ReminderTypeKey = '24h' | '1h' | '30m' | '15m' | '5m' | 'atTime';

export type ReminderPrefKey =
  | 'reminder24h'
  | 'reminder1h'
  | 'reminder30m'
  | 'reminder15m'
  | 'reminder5m'
  | 'reminderAtTime';

export const REMINDER_CHANNELS: Array<{
  type: ReminderTypeKey;
  prefKey: ReminderPrefKey;
  offsetMinutes: number;
  title: string;
  description: string;
  phrase: string;
}> = [
  {
    type: '24h',
    prefKey: 'reminder24h',
    offsetMinutes: 24 * 60,
    title: '24 horas antes',
    description: 'Lembrete prévio um dia antes do compromisso.',
    phrase: 'em 24 horas',
  },
  {
    type: '1h',
    prefKey: 'reminder1h',
    offsetMinutes: 60,
    title: '1 hora antes',
    description: 'Aviso de preparação uma hora antes do início.',
    phrase: 'em 1 hora',
  },
  {
    type: '30m',
    prefKey: 'reminder30m',
    offsetMinutes: 30,
    title: '30 minutos antes',
    description: 'Lembrete intermediário para organizar pauta e link.',
    phrase: 'em 30 minutos',
  },
  {
    type: '15m',
    prefKey: 'reminder15m',
    offsetMinutes: 15,
    title: '15 minutos antes',
    description: 'Alerta próximo do início da reunião.',
    phrase: 'em 15 minutos',
  },
  {
    type: '5m',
    prefKey: 'reminder5m',
    offsetMinutes: 5,
    title: '5 minutos antes',
    description: 'Aviso final para entrada pontual na sala.',
    phrase: 'em 5 minutos',
  },
  {
    type: 'atTime',
    prefKey: 'reminderAtTime',
    offsetMinutes: 0,
    title: 'No horário da reunião',
    description: 'Notificação exata no minuto de início agendado.',
    phrase: 'agora',
  },
];

export interface ScheduledReminderItem {
  idempotencyKey: string;
  meeting: Meeting;
  reminderType: ReminderTypeKey;
  label: string;
  scheduledUtcMs: number;
  scheduledDateBR: string;
  scheduledTimeSP: string;
  status: 'scheduled' | 'due' | 'sent_server' | 'sent_local';
}

export function buildIdempotencyKey(meeting: Meeting, reminderType: ReminderTypeKey): string {
  const version = meeting.scheduleVersion || 1;
  return `${meeting.id}_v${version}_${reminderType}_${meeting.meetingDate}_${meeting.startTime.replace(':', '')}`;
}

export function formatReminderNotificationText(
  meeting: Meeting,
  reminderType: ReminderTypeKey
): { title: string; body: string } {
  const title = 'LUCRE CODE — Lembrete de reunião';
  const companySuffix = meeting.companyName ? ` (${meeting.companyName})` : '';
  const channel = REMINDER_CHANNELS.find((c) => c.type === reminderType);

  if (reminderType === 'atTime') {
    return {
      title,
      body: `Sua reunião com ${meeting.contactName}${companySuffix} começa agora às ${meeting.startTime}.`,
    };
  }
  return {
    title,
    body: `Você tem uma reunião com ${meeting.contactName}${companySuffix} ${channel?.phrase || ''} (${meeting.startTime}).`,
  };
}

export function getLocallySentKeys(): Set<string> {
  try {
    const raw = localStorage.getItem('lucre_fired_reminders_v1');
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

export function markLocallySentKey(key: string): void {
  try {
    const existing = Array.from(getLocallySentKeys());
    if (!existing.includes(key)) {
      const next = [...existing.slice(-200), key];
      localStorage.setItem('lucre_fired_reminders_v1', JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function computeScheduledReminders(
  meetings: Meeting[],
  preferences: NotificationPreferences | null,
  logs: NotificationLog[],
  nowMs: number = Date.now()
): ScheduledReminderItem[] {
  const activePrefs = {
    reminder24h: preferences?.reminder24h ?? true,
    reminder1h: preferences?.reminder1h ?? true,
    reminder30m: preferences?.reminder30m ?? true,
    reminder15m: preferences?.reminder15m ?? true,
    reminder5m: preferences?.reminder5m ?? true,
    reminderAtTime: preferences?.reminderAtTime ?? true,
  };

  const serverSentKeys = new Set(logs.map((l) => l.idempotencyKey));
  const localSentKeys = getLocallySentKeys();

  const items: ScheduledReminderItem[] = [];

  for (const meeting of meetings) {
    if (meeting.status !== 'Agendada' && meeting.status !== 'Reagendada') {
      continue;
    }

    const startUtc = saoPauloToUtcDate(meeting.meetingDate, meeting.startTime).getTime();
    if (startUtc < nowMs - 5 * 60 * 1000) {
      continue;
    }

    for (const cfg of REMINDER_CHANNELS) {
      if (!activePrefs[cfg.prefKey]) continue;

      const scheduledUtcMs = startUtc - cfg.offsetMinutes * 60 * 1000;
      // Hide reminders that expired more than 3 minutes ago unless already logged
      const key = buildIdempotencyKey(meeting, cfg.type);
      const isServerSent = serverSentKeys.has(key);
      const isLocalSent = localSentKeys.has(key);

      if (scheduledUtcMs < nowMs - 3 * 60 * 1000 && !isServerSent && !isLocalSent) {
        continue;
      }

      const sp = getNowInSaoPaulo(new Date(scheduledUtcMs));
      let status: ScheduledReminderItem['status'] = 'scheduled';
      if (isServerSent) status = 'sent_server';
      else if (isLocalSent) status = 'sent_local';
      else if (nowMs >= scheduledUtcMs) status = 'due';

      items.push({
        idempotencyKey: key,
        meeting,
        reminderType: cfg.type,
        label: cfg.title,
        scheduledUtcMs,
        scheduledDateBR: sp.formattedDateBR,
        scheduledTimeSP: sp.timeStr,
        status,
      });
    }
  }

  return items.sort((a, b) => a.scheduledUtcMs - b.scheduledUtcMs);
}

export function formatScheduledTimeLabel(scheduledUtcMs: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: SAO_PAULO_TZ,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(scheduledUtcMs));
}
