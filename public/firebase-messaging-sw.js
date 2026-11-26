/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js');

const urlParams = new URL(self.location.href).searchParams;
const firebaseConfig = {
  apiKey: urlParams.get('apiKey') || 'AIzaSyA04QdDLWPuJFfOOyELRjge6CFh7EcI29A',
  authDomain: urlParams.get('authDomain') || 'lucrecode-agenda-inteligente.firebaseapp.com',
  projectId: urlParams.get('projectId') || 'lucrecode-agenda-inteligente',
  storageBucket: urlParams.get('storageBucket') || 'lucrecode-agenda-inteligente.firebasestorage.app',
  messagingSenderId: urlParams.get('messagingSenderId') || '641398069176',
  appId: urlParams.get('appId') || '1:641398069176:web:e50ac6beefa1eb99b2214d',
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const messaging = firebase.messaging();
const shownReminderTags = new Set();
const scheduledTimers = new Map();
const RECOVERY_WINDOW_MS = 3 * 60 * 1000;
const MAX_SW_TIMER_MS = 6 * 60 * 60 * 1000;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

async function displayUniqueNotification(title, options) {
  const tag = options?.tag || 'lucre-code-reminder';
  if (tag && shownReminderTags.has(tag)) {
    return;
  }

  try {
    const existing = await self.registration.getNotifications({ tag });
    if (existing && existing.length > 0) {
      shownReminderTags.add(tag);
      return;
    }
  } catch {
    // ignore getNotifications errors on older browsers
  }

  if (tag) {
    shownReminderTags.add(tag);
    if (shownReminderTags.size > 300) {
      const oldest = shownReminderTags.values().next().value;
      shownReminderTags.delete(oldest);
    }
  }

  await self.registration.showNotification(title, options);
}

async function notifyClientsDispatched(idempotencyKey) {
  if (!idempotencyKey) return;
  try {
    const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientList) {
      client.postMessage({
        type: 'LUCRE_REMINDER_DISPATCHED',
        idempotencyKey,
      });
    }
  } catch {
    // ignore postMessage errors
  }
}

function buildNotificationOptions(params) {
  const meetingId = params.meetingId || '';
  const tag = params.tag || (meetingId ? `lucre-meeting-${meetingId}` : 'lucre-reminder');
  return {
    body: params.body || 'Você tem uma reunião agendada.',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag,
    renotify: true,
    requireInteraction: true,
    vibrate: [200, 100, 200],
    actions: meetingId ? [{ action: 'open', title: 'Abrir reunião' }] : [],
    data: {
      meetingId,
      url: meetingId ? `/?meetingId=${encodeURIComponent(meetingId)}` : '/',
    },
  };
}

messaging.onBackgroundMessage((payload) => {
  const notificationTitle =
    payload?.notification?.title || payload?.data?.title || 'LUCRE CODE — Lembrete de reunião';
  const notificationBody =
    payload?.notification?.body || payload?.data?.body || 'Você tem uma reunião agendada.';
  const meetingId = payload?.data?.meetingId || '';
  const tag =
    payload?.data?.idempotencyKey || (meetingId ? `lucre-meeting-${meetingId}` : 'lucre-reminder');

  return displayUniqueNotification(
    notificationTitle,
    buildNotificationOptions({
      body: notificationBody,
      meetingId,
      tag,
    })
  );
});

function clearScheduledTimers() {
  for (const timerId of scheduledTimers.values()) {
    clearTimeout(timerId);
  }
  scheduledTimers.clear();
}

function scheduleRealTimeReminders(reminders) {
  clearScheduledTimers();
  if (!Array.isArray(reminders) || reminders.length === 0) {
    return;
  }

  const now = Date.now();
  for (const item of reminders) {
    if (!item || !item.idempotencyKey || typeof item.scheduledUtcMs !== 'number') {
      continue;
    }
    if (shownReminderTags.has(item.idempotencyKey)) {
      continue;
    }

    const delayMs = item.scheduledUtcMs - now;
    const triggerNotification = () => {
      scheduledTimers.delete(item.idempotencyKey);
      displayUniqueNotification(
        item.title || 'LUCRE CODE — Lembrete de reunião',
        buildNotificationOptions({
          body: item.body,
          meetingId: item.meetingId || '',
          tag: item.idempotencyKey,
        })
      ).then(() => notifyClientsDispatched(item.idempotencyKey));
    };

    if (delayMs <= 0 && Math.abs(delayMs) <= RECOVERY_WINDOW_MS) {
      triggerNotification();
    } else if (delayMs > 0 && delayMs <= MAX_SW_TIMER_MS) {
      const timerId = setTimeout(triggerNotification, delayMs);
      scheduledTimers.set(item.idempotencyKey, timerId);
    }
  }
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'LUCRE_SYNC_REMINDERS') {
    scheduleRealTimeReminders(data.reminders);
  } else if (data.type === 'LUCRE_SHOW_NOTIFICATION' && data.payload) {
    const p = data.payload;
    event.waitUntil(
      displayUniqueNotification(
        p.title || 'LUCRE CODE — Lembrete de reunião',
        buildNotificationOptions({
          body: p.body || '',
          meetingId: p.meetingId || '',
          tag: p.tag || `lucre-local-${Date.now()}`,
        })
      )
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const meetingId = event.notification?.data?.meetingId || '';
  const targetUrl = event.notification?.data?.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({
            type: 'LUCRE_NOTIFICATION_CLICK',
            meetingId,
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
