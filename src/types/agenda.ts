import type { Timestamp } from 'firebase/firestore';

export const SAO_PAULO_TZ = 'America/Sao_Paulo';
export const OWNER_EMAIL = import.meta.env.VITE_OWNER_EMAIL || 'ativadordamente7@gmail.com';

export type MeetingType =
  | 'Comercial'
  | 'Estratégica'
  | 'Apresentação'
  | 'Mentoria'
  | 'Follow-up'
  | 'Outra';

export type MeetingStatus =
  | 'Agendada'
  | 'Realizada'
  | 'Cancelada'
  | 'Reagendada'
  | 'Não compareceu';

export type NavSection =
  | 'dashboard'
  | 'agenda'
  | 'meetings'
  | 'history'
  | 'notifications'
  | 'settings';

export type CalendarViewMode = 'day' | 'week' | 'month';

export type MeetingFilter =
  | 'all'
  | 'today'
  | 'tomorrow'
  | 'week'
  | 'upcoming'
  | 'realizada'
  | 'cancelada'
  | 'nao_compareceu';

export const MEETING_TYPES: MeetingType[] = [
  'Comercial',
  'Estratégica',
  'Apresentação',
  'Mentoria',
  'Follow-up',
  'Outra',
];

export const MEETING_STATUSES: MeetingStatus[] = [
  'Agendada',
  'Realizada',
  'Cancelada',
  'Reagendada',
  'Não compareceu',
];

export const DURATION_PRESETS = [
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '45 min', minutes: 45 },
  { label: '1 hora', minutes: 60 },
  { label: '1h30', minutes: 90 },
  { label: '2 horas', minutes: 120 },
];

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  timezone: 'America/Sao_Paulo';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Meeting {
  id: string;
  userId: string;
  contactName: string;
  companyName: string;
  phone: string;
  email: string;
  meetingDate: string; // YYYY-MM-DD (America/Sao_Paulo)
  startTime: string;   // HH:mm
  endTime: string;     // HH:mm
  meetingType: MeetingType;
  meetingLink: string;
  notes: string;
  status: MeetingStatus;
  scheduleVersion: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MeetingFormData {
  contactName: string;
  companyName: string;
  phone: string;
  email: string;
  meetingDate: string;
  startTime: string;
  endTime: string;
  meetingType: MeetingType;
  meetingLink: string;
  notes: string;
  status: MeetingStatus;
}

export interface NotificationPreferences {
  userId: string;
  reminder24h: boolean;
  reminder1h: boolean;
  reminder30m: boolean;
  reminder15m: boolean;
  reminder5m: boolean;
  reminderAtTime: boolean;
  vapidPublicKey?: string;
  updatedAt?: Timestamp;
}

export type DevicePlatform = 'Mac' | 'iPhone' | 'Android' | 'Desktop' | 'Outro';

export interface NotificationDevice {
  id: string;
  userId: string;
  token: string;
  deviceName: string;
  platform: DevicePlatform;
  userAgent?: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NotificationLog {
  id: string;
  userId: string;
  meetingId: string;
  reminderType: '24h' | '1h' | '30m' | '15m' | '5m' | 'atTime' | 'test';
  scheduleVersion: number;
  scheduledAt?: Timestamp;
  sentAt?: Timestamp;
  deliveryStatus: 'sent_to_fcm' | 'partial_failure' | 'failed' | 'no_active_devices' | 'invalidated';
  idempotencyKey: string;
  successCount?: number;
  failureCount?: number;
  errorSummary?: string;
}
