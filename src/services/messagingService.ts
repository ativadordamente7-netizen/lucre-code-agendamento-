import { getToken, onMessage, type MessagePayload } from 'firebase/messaging';
import { httpsCallable } from 'firebase/functions';
import { firebaseConfig, functions, getMessagingSafe } from '../lib/firebase';
import { detectDevicePlatform } from '../hooks/usePWAInstall';
import type { NotificationDevice } from '../types/agenda';
import { upsertNotificationDevice } from './agendaService';

export interface NotificationCapability {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  requiresIOSInstall: boolean;
  vapidConfigured: boolean;
  reason?: string;
}

export interface ServiceWorkerReminderPayload {
  idempotencyKey: string;
  meetingId: string;
  title: string;
  body: string;
  scheduledUtcMs: number;
}

const FCM_SW_SCOPE = '/firebase-cloud-messaging-push-scope';
let swRegistrationPromise: Promise<ServiceWorkerRegistration> | null = null;

export function getVapidKey(override?: string): string {
  return (override || import.meta.env.VITE_FIREBASE_VAPID_KEY || '').trim();
}

export function getNotificationCapability(vapidOverride?: string): NotificationCapability {
  const vapidConfigured = getVapidKey(vapidOverride).length > 0;
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return {
      supported: false,
      permission: 'unsupported',
      requiresIOSInstall: false,
      vapidConfigured,
      reason: 'Este navegador não oferece suporte à API de Web Push Notifications.',
    };
  }

  const device = detectDevicePlatform();
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  if (device.isIOS && !isStandalone) {
    return {
      supported: false,
      permission: Notification.permission,
      requiresIOSInstall: true,
      vapidConfigured,
      reason:
        'No iPhone/iPad (iOS 16.4+), é obrigatório adicionar o Lucre Code à Tela de Início pelo Safari antes de ativar notificações Push.',
    };
  }

  return {
    supported: true,
    permission: Notification.permission,
    requiresIOSInstall: false,
    vapidConfigured,
  };
}

async function waitForActiveServiceWorker(
  registration: ServiceWorkerRegistration
): Promise<ServiceWorkerRegistration> {
  if (registration.active) {
    return registration;
  }

  const worker = registration.installing || registration.waiting;
  if (!worker) {
    return registration;
  }

  await new Promise<void>((resolve) => {
    const timeout = setTimeout(() => {
      worker.removeEventListener('statechange', onStateChange);
      resolve();
    }, 6000);

    const onStateChange = () => {
      if (worker.state === 'activated' || worker.state === 'redundant') {
        clearTimeout(timeout);
        worker.removeEventListener('statechange', onStateChange);
        resolve();
      }
    };

    worker.addEventListener('statechange', onStateChange);
  });

  return registration;
}

export async function registerFcmServiceWorker(): Promise<ServiceWorkerRegistration> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    throw new Error('Service Worker não suportado neste navegador.');
  }

  if (!swRegistrationPromise) {
    swRegistrationPromise = (async () => {
      const params = new URLSearchParams({
        apiKey: firebaseConfig.apiKey,
        authDomain: firebaseConfig.authDomain,
        projectId: firebaseConfig.projectId,
        storageBucket: firebaseConfig.storageBucket,
        messagingSenderId: firebaseConfig.messagingSenderId,
        appId: firebaseConfig.appId,
      });

      const swUrl = `/firebase-messaging-sw.js?${params.toString()}`;
      const existing = await navigator.serviceWorker.getRegistration(FCM_SW_SCOPE);
      const registration =
        existing ||
        (await navigator.serviceWorker.register(swUrl, {
          scope: FCM_SW_SCOPE,
        }));

      return waitForActiveServiceWorker(registration);
    })().catch((err) => {
      swRegistrationPromise = null;
      throw err;
    });
  }

  return swRegistrationPromise;
}

function formatFcmErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const message = err instanceof Error ? err.message : String(err);

  if (code === 'messaging/permission-blocked' || message.includes('permission-blocked')) {
    return 'Permissão bloqueada pelo navegador. Libere as notificações nas configurações do site.';
  }
  if (
    code === 'messaging/invalid-vapid-key' ||
    message.includes('applicationServerKey') ||
    message.includes('InvalidAccessError')
  ) {
    return 'A chave pública VAPID informada é inválida. Copie o par de chaves Web Push completo do Firebase Console → Cloud Messaging.';
  }
  if (code === 'messaging/unsupported-browser') {
    return 'Este navegador não oferece suporte completo ao Firebase Cloud Messaging.';
  }
  return `Erro ao registrar dispositivo FCM: ${message}`;
}

export async function showDeviceNotification(params: {
  title: string;
  body: string;
  meetingId?: string;
  tag?: string;
}): Promise<{ ok: boolean; message: string }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, message: 'API de notificações indisponível neste navegador.' };
  }

  if (Notification.permission !== 'granted') {
    return { ok: false, message: 'Permissão de notificações não concedida neste navegador.' };
  }

  try {
    if ('serviceWorker' in navigator) {
      let reg =
        (await navigator.serviceWorker.getRegistration(FCM_SW_SCOPE)) ||
        (await navigator.serviceWorker.getRegistration('/'));

      if (!reg) {
        try {
          reg = await registerFcmServiceWorker();
        } catch {
          reg = await navigator.serviceWorker.ready;
        }
      }

      if (reg && 'showNotification' in reg) {
        await reg.showNotification(params.title, {
          body: params.body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: params.tag || 'lucre-code-reminder',
          requireInteraction: true,
          data: {
            meetingId: params.meetingId || '',
            url: params.meetingId ? `/?meetingId=${encodeURIComponent(params.meetingId)}` : '/',
          },
        });
        return { ok: true, message: 'Notificação exibida neste dispositivo via Service Worker.' };
      }
    }

    const notif = new Notification(params.title, {
      body: params.body,
      icon: '/pwa-192x192.png',
      tag: params.tag || 'lucre-code-reminder',
    });
    notif.onclick = () => {
      window.focus();
      if (params.meetingId) {
        window.history.pushState({}, '', `/?meetingId=${encodeURIComponent(params.meetingId)}`);
      }
    };
    return { ok: true, message: 'Notificação exibida neste dispositivo.' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, message: `Não foi possível exibir a notificação: ${msg}` };
  }
}

export async function syncScheduledRemindersWithServiceWorker(
  reminders: ServiceWorkerReminderPayload[]
): Promise<void> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted' ||
    !('serviceWorker' in navigator)
  ) {
    return;
  }

  try {
    const reg = await registerFcmServiceWorker();
    reg.active?.postMessage({
      type: 'LUCRE_SYNC_REMINDERS',
      reminders,
    });
  } catch {
    // Non-fatal if SW is not yet active in preview/incognito
  }
}

export async function sendLocalDeviceTestNotification(): Promise<{
  ok: boolean;
  message: string;
}> {
  const capability = getNotificationCapability();
  if (!capability.supported) {
    return {
      ok: false,
      message: capability.reason || 'Notificações não suportadas neste ambiente.',
    };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return {
      ok: false,
      message:
        permission === 'denied'
          ? 'Permissão bloqueada no navegador. Libere as notificações nas configurações do site.'
          : 'Permissão de notificações não concedida.',
    };
  }

  return showDeviceNotification({
    title: 'LUCRE CODE — Lembrete de reunião',
    body: 'Notificação de teste ativa neste dispositivo. Seus alertas de horário de São Paulo estão prontos.',
    tag: `lucre-local-test-${Date.now()}`,
  });
}

export async function requestAndRegisterPushDevice(params: {
  userId: string;
  deviceName?: string;
  existingDevices: NotificationDevice[];
  vapidPublicKeyOverride?: string;
}): Promise<{
  ok: boolean;
  token?: string;
  deviceId?: string;
  message: string;
}> {
  const capability = getNotificationCapability(params.vapidPublicKeyOverride);
  if (!capability.supported) {
    return {
      ok: false,
      message: capability.reason || 'Notificações Push não suportadas neste ambiente.',
    };
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission !== 'granted') {
    return {
      ok: false,
      message:
        permission === 'denied'
          ? 'Permissão bloqueada pelo navegador. Libere as notificações nas configurações do site e tente novamente.'
          : 'Permissão de notificações não concedida.',
    };
  }

  let registration: ServiceWorkerRegistration | undefined;
  try {
    registration = await registerFcmServiceWorker();
  } catch {
    // Continue to check VAPID / messaging
  }

  const vapidKey = getVapidKey(params.vapidPublicKeyOverride);
  if (!vapidKey) {
    return {
      ok: false,
      message:
        'Permissão concedida no navegador para lembretes em tempo real! Para Web Push em 2º plano (navegador fechado), salve sua chave pública VAPID do Firebase Console abaixo.',
    };
  }

  const messaging = await getMessagingSafe();
  if (!messaging) {
    return {
      ok: false,
      message: 'Firebase Cloud Messaging não é suportado por este navegador.',
    };
  }

  try {
    const activeRegistration = registration || (await registerFcmServiceWorker());
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: activeRegistration,
    });

    if (!token) {
      return {
        ok: false,
        message: 'Não foi possível obter o token FCM para este dispositivo.',
      };
    }

    const deviceInfo = detectDevicePlatform();
    const deviceId = await upsertNotificationDevice({
      userId: params.userId,
      token,
      deviceName: params.deviceName?.trim() || deviceInfo.defaultDeviceName,
      platform: deviceInfo.platform,
      existingDevices: params.existingDevices,
    });

    return {
      ok: true,
      token,
      deviceId,
      message: 'Dispositivo autorizado e registrado com sucesso no Firestore para Web Push via FCM.',
    };
  } catch (err) {
    return {
      ok: false,
      message: formatFcmErrorMessage(err),
    };
  }
}

export async function syncPushTokenIfGranted(params: {
  userId: string;
  existingDevices: NotificationDevice[];
  vapidPublicKeyOverride?: string;
}): Promise<string | null> {
  const capability = getNotificationCapability(params.vapidPublicKeyOverride);
  if (!capability.supported || capability.permission !== 'granted') {
    return null;
  }

  const vapidKey = getVapidKey(params.vapidPublicKeyOverride);
  if (!vapidKey) {
    return null;
  }

  const messaging = await getMessagingSafe();
  if (!messaging) {
    return null;
  }

  try {
    const registration = await registerFcmServiceWorker();
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });

    if (!token) return null;

    const alreadyActive = params.existingDevices.some(
      (d) => d.token === token && d.isActive
    );
    if (!alreadyActive) {
      const deviceInfo = detectDevicePlatform();
      await upsertNotificationDevice({
        userId: params.userId,
        token,
        deviceName: deviceInfo.defaultDeviceName,
        platform: deviceInfo.platform,
        existingDevices: params.existingDevices,
      });
    }

    return token;
  } catch {
    return null;
  }
}

export async function subscribeForegroundMessages(
  onReceive: (payload: MessagePayload) => void
): Promise<() => void> {
  const messaging = await getMessagingSafe();
  if (!messaging) {
    return () => {};
  }
  return onMessage(messaging, onReceive);
}

export async function sendServerTestNotification(): Promise<{
  ok: boolean;
  message: string;
}> {
  try {
    const callable = httpsCallable<
      Record<string, never>,
      {
        deliveryStatus: string;
        successCount: number;
        failureCount: number;
        errorSummary: string;
      }
    >(functions, 'sendTestNotification');

    const res = await callable({});
    const data = res.data;

    if (data.deliveryStatus === 'no_active_devices') {
      return {
        ok: false,
        message: 'Nenhum dispositivo ativo registrado no Firestore. Registre este dispositivo primeiro na Central de Notificações.',
      };
    }

    if (data.successCount > 0) {
      return {
        ok: true,
        message: `Notificação real enviada pelo servidor via FCM para ${data.successCount} dispositivo(s).`,
      };
    }

    return {
      ok: false,
      message: `Falha no envio FCM (${data.deliveryStatus}): ${data.errorSummary || 'verifique os tokens registrados.'}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      message:
        `Cloud Function 'sendTestNotification' ainda não implantada ou plano Blaze pendente no Firebase Console. Detalhe: ${msg}`,
    };
  }
}
