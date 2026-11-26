import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  enableNetwork,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  DevicePlatform,
  Meeting,
  MeetingFormData,
  MeetingStatus,
  NotificationDevice,
  NotificationLog,
  NotificationPreferences,
} from '../types/agenda';

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function isTransientOfflineError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code = (error as { code?: string })?.code || '';
  return (
    msg.includes('the client is offline') ||
    code === 'unavailable' ||
    code === 'firestore/unavailable'
  );
}

async function withFirestoreRetry<T>(operation: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientOfflineError(error) || attempt === maxAttempts - 1) {
        throw error;
      }
      await enableNetwork(db).catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  throw lastError;
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    await withFirestoreRetry(async () => {
      const snap = await getDoc(ref);
      const displayName = clampStr(user.displayName || user.email || 'Proprietário', 120);
      const photoURL = clampStr(user.photoURL || '', 500);

      if (!snap.exists()) {
        await setDoc(ref, {
          uid: user.uid,
          email: clampStr(user.email || '', 160),
          displayName,
          ...(photoURL ? { photoURL } : {}),
          timezone: 'America/Sao_Paulo',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          displayName,
          ...(photoURL ? { photoURL } : {}),
          timezone: 'America/Sao_Paulo',
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureNotificationPreferences(userId: string): Promise<void> {
  const path = `notificationPreferences/${userId}`;
  const ref = doc(db, 'notificationPreferences', userId);
  try {
    await withFirestoreRetry(async () => {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          userId,
          reminder24h: true,
          reminder1h: true,
          reminder30m: true,
          reminder15m: true,
          reminder5m: true,
          reminderAtTime: true,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateNotificationPreferences(
  userId: string,
  prefs: Omit<NotificationPreferences, 'userId' | 'updatedAt'>
): Promise<void> {
  const path = `notificationPreferences/${userId}`;
  const ref = doc(db, 'notificationPreferences', userId);
  try {
    const payload: Record<string, unknown> = {
      reminder24h: Boolean(prefs.reminder24h),
      reminder1h: Boolean(prefs.reminder1h),
      reminder30m: Boolean(prefs.reminder30m),
      reminder15m: Boolean(prefs.reminder15m),
      reminder5m: Boolean(prefs.reminder5m),
      reminderAtTime: Boolean(prefs.reminderAtTime),
      updatedAt: serverTimestamp(),
    };
    if (typeof prefs.vapidPublicKey === 'string') {
      payload.vapidPublicKey = clampStr(prefs.vapidPublicKey, 200);
    }
    await withFirestoreRetry(() => updateDoc(ref, payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeMeetings(
  userId: string,
  onData: (meetings: Meeting[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'meetings'),
    where('userId', '==', userId),
    orderBy('meetingDate', 'asc'),
    orderBy('startTime', 'asc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as Meeting);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'meetings');
    }
  );
}

export function subscribeNotificationPreferences(
  userId: string,
  onData: (prefs: NotificationPreferences | null) => void
): Unsubscribe {
  const path = `notificationPreferences/${userId}`;
  return onSnapshot(
    doc(db, 'notificationPreferences', userId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as NotificationPreferences) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeNotificationDevices(
  userId: string,
  onData: (devices: NotificationDevice[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'notificationDevices'),
    where('userId', '==', userId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const devices = snap.docs.map((d) => d.data() as NotificationDevice);
      devices.sort((a, b) => {
        const aTime = a.updatedAt?.toMillis?.() || 0;
        const bTime = b.updatedAt?.toMillis?.() || 0;
        return bTime - aTime;
      });
      onData(devices);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notificationDevices');
    }
  );
}

export function subscribeNotificationLogs(
  userId: string,
  onData: (logs: NotificationLog[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'notificationLogs'),
    where('userId', '==', userId),
    orderBy('sentAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as NotificationLog));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notificationLogs');
    }
  );
}

export async function createMeeting(userId: string, data: MeetingFormData): Promise<string> {
  const id = generateId('mtg');
  const path = `meetings/${id}`;
  try {
    await setDoc(doc(db, 'meetings', id), {
      id,
      userId,
      contactName: clampStr(data.contactName, 120),
      companyName: clampStr(data.companyName, 120),
      phone: clampStr(data.phone, 32),
      email: clampStr(data.email, 160),
      meetingDate: data.meetingDate,
      startTime: data.startTime,
      endTime: data.endTime,
      meetingType: data.meetingType,
      meetingLink: clampStr(data.meetingLink, 500),
      notes: clampStr(data.notes, 2000),
      status: data.status || 'Agendada',
      scheduleVersion: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMeeting(
  existing: Meeting,
  data: MeetingFormData,
  isReschedule: boolean
): Promise<void> {
  const path = `meetings/${existing.id}`;
  const ref = doc(db, 'meetings', existing.id);

  const dateTimeOrStatusChanged =
    isReschedule ||
    existing.meetingDate !== data.meetingDate ||
    existing.startTime !== data.startTime ||
    existing.endTime !== data.endTime ||
    existing.status !== data.status;

  try {
    if (dateTimeOrStatusChanged) {
      const nextStatus: MeetingStatus =
        (existing.meetingDate !== data.meetingDate || existing.startTime !== data.startTime) &&
        data.status === 'Agendada'
          ? 'Reagendada'
          : data.status;

      await updateDoc(ref, {
        contactName: clampStr(data.contactName, 120),
        companyName: clampStr(data.companyName, 120),
        phone: clampStr(data.phone, 32),
        email: clampStr(data.email, 160),
        meetingDate: data.meetingDate,
        startTime: data.startTime,
        endTime: data.endTime,
        meetingType: data.meetingType,
        meetingLink: clampStr(data.meetingLink, 500),
        notes: clampStr(data.notes, 2000),
        status: nextStatus,
        scheduleVersion: (existing.scheduleVersion || 1) + 1,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        contactName: clampStr(data.contactName, 120),
        companyName: clampStr(data.companyName, 120),
        phone: clampStr(data.phone, 32),
        email: clampStr(data.email, 160),
        meetingType: data.meetingType,
        meetingLink: clampStr(data.meetingLink, 500),
        notes: clampStr(data.notes, 2000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMeetingStatus(meetingId: string, status: MeetingStatus): Promise<void> {
  const path = `meetings/${meetingId}`;
  try {
    await updateDoc(doc(db, 'meetings', meetingId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMeeting(meetingId: string): Promise<void> {
  const path = `meetings/${meetingId}`;
  try {
    await deleteDoc(doc(db, 'meetings', meetingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertNotificationDevice(params: {
  userId: string;
  token: string;
  deviceName: string;
  platform: DevicePlatform;
  existingDevices: NotificationDevice[];
}): Promise<string> {
  const existingByToken = params.existingDevices.find((d) => d.token === params.token);
  const ua = typeof navigator !== 'undefined' ? clampStr(navigator.userAgent, 300) : '';

  if (existingByToken) {
    const path = `notificationDevices/${existingByToken.id}`;
    try {
      await withFirestoreRetry(() =>
        updateDoc(doc(db, 'notificationDevices', existingByToken.id), {
          token: clampStr(params.token, 512),
          deviceName: clampStr(params.deviceName, 80),
          platform: params.platform,
          userAgent: ua,
          isActive: true,
          updatedAt: serverTimestamp(),
        })
      );
      return existingByToken.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  const id = generateId('dev');
  const path = `notificationDevices/${id}`;
  try {
    await withFirestoreRetry(() =>
      setDoc(doc(db, 'notificationDevices', id), {
        id,
        userId: params.userId,
        token: clampStr(params.token, 512),
        deviceName: clampStr(params.deviceName, 80),
        platform: params.platform,
        userAgent: ua,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleNotificationDevice(deviceId: string, isActive: boolean): Promise<void> {
  const path = `notificationDevices/${deviceId}`;
  try {
    await updateDoc(doc(db, 'notificationDevices', deviceId), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeNotificationDevice(deviceId: string): Promise<void> {
  const path = `notificationDevices/${deviceId}`;
  try {
    await deleteDoc(doc(db, 'notificationDevices', deviceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
