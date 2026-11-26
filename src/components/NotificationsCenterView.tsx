import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  KeyRound,
  Laptop,
  Send,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type {
  Meeting,
  NotificationDevice,
  NotificationLog,
  NotificationPreferences,
} from '../types/agenda';
import {
  getNotificationCapability,
  getVapidKey,
  requestAndRegisterPushDevice,
  sendLocalDeviceTestNotification,
} from '../services/messagingService';
import {
  removeNotificationDevice,
  toggleNotificationDevice,
  updateNotificationPreferences,
} from '../services/agendaService';
import { formatTimestampSaoPaulo } from '../utils/dateTime';
import {
  computeScheduledReminders,
  formatScheduledTimeLabel,
  REMINDER_CHANNELS,
  type ReminderPrefKey,
} from '../utils/reminders';
import { detectDevicePlatform } from '../hooks/usePWAInstall';

interface NotificationsCenterViewProps {
  userId: string;
  meetings: Meeting[];
  preferences: NotificationPreferences | null;
  devices: NotificationDevice[];
  logs: NotificationLog[];
  onSelectMeeting: (meeting: Meeting) => void;
  onOpenSettings: () => void;
}

export const NotificationsCenterView: React.FC<NotificationsCenterViewProps> = ({
  userId,
  meetings,
  preferences,
  devices,
  logs,
  onSelectMeeting,
  onOpenSettings,
}) => {
  const defaultDevice = detectDevicePlatform();
  const [deviceName, setDeviceName] = useState(defaultDevice.defaultDeviceName);
  const [vapidInput, setVapidInput] = useState(preferences?.vapidPublicKey || '');
  const [savingVapid, setSavingVapid] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [testingLocal, setTestingLocal] = useState(false);
  const [savingPref, setSavingPref] = useState<string | null>(null);
  const [prefSavedMsg, setPrefSavedMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [capability, setCapability] = useState(() =>
    getNotificationCapability(preferences?.vapidPublicKey)
  );

  useEffect(() => {
    setVapidInput(preferences?.vapidPublicKey || '');
    setCapability(getNotificationCapability(preferences?.vapidPublicKey));
  }, [preferences?.vapidPublicKey]);

  const currentPrefs = useMemo(
    () => ({
      reminder24h: preferences?.reminder24h ?? true,
      reminder1h: preferences?.reminder1h ?? true,
      reminder30m: preferences?.reminder30m ?? true,
      reminder15m: preferences?.reminder15m ?? true,
      reminder5m: preferences?.reminder5m ?? true,
      reminderAtTime: preferences?.reminderAtTime ?? true,
      vapidPublicKey: preferences?.vapidPublicKey ?? '',
    }),
    [preferences]
  );

  const scheduledReminders = useMemo(
    () => computeScheduledReminders(meetings, preferences, logs).slice(0, 20),
    [meetings, preferences, logs]
  );

  const persistPrefs = async (
    next: Omit<NotificationPreferences, 'userId' | 'updatedAt'>,
    label: string
  ) => {
    setSavingPref(label);
    setPrefSavedMsg(null);
    try {
      await updateNotificationPreferences(userId, next);
      setPrefSavedMsg('Preferências salvas na nuvem.');
      setTimeout(() => setPrefSavedMsg(null), 2500);
    } finally {
      setSavingPref(null);
    }
  };

  const handleTogglePreference = async (key: ReminderPrefKey) => {
    await persistPrefs(
      {
        ...currentPrefs,
        [key]: !currentPrefs[key],
      },
      key
    );
  };

  const applyPreset = async (preset: 'all' | 'essential' | 'none') => {
    const nextFlags =
      preset === 'all'
        ? {
            reminder24h: true,
            reminder1h: true,
            reminder30m: true,
            reminder15m: true,
            reminder5m: true,
            reminderAtTime: true,
          }
        : preset === 'essential'
          ? {
              reminder24h: false,
              reminder1h: true,
              reminder30m: false,
              reminder15m: true,
              reminder5m: false,
              reminderAtTime: true,
            }
          : {
              reminder24h: false,
              reminder1h: false,
              reminder30m: false,
              reminder15m: false,
              reminder5m: false,
              reminderAtTime: false,
            };

    await persistPrefs(
      {
        ...currentPrefs,
        ...nextFlags,
      },
      'preset'
    );
  };

  const handleSaveVapid = async () => {
    setSavingVapid(true);
    setFeedback(null);
    try {
      await updateNotificationPreferences(userId, {
        ...currentPrefs,
        vapidPublicKey: vapidInput.trim(),
      });
      setCapability(getNotificationCapability(vapidInput.trim()));
      setFeedback({
        ok: true,
        text: vapidInput.trim()
          ? 'Chave pública VAPID salva no Firestore. Agora clique em "Autorizar e Registrar Dispositivo".'
          : 'Chave VAPID removida do perfil.',
      });
    } finally {
      setSavingVapid(false);
    }
  };

  const handleRegisterDevice = async () => {
    setRegistering(true);
    setFeedback(null);
    try {
      const effectiveVapid = vapidInput.trim() || preferences?.vapidPublicKey;
      const res = await requestAndRegisterPushDevice({
        userId,
        deviceName,
        existingDevices: devices,
        vapidPublicKeyOverride: effectiveVapid,
      });
      setCapability(getNotificationCapability(effectiveVapid));
      setFeedback({ ok: res.ok, text: res.message });
    } finally {
      setRegistering(false);
    }
  };

  const handleLocalTest = async () => {
    setTestingLocal(true);
    setFeedback(null);
    try {
      const res = await sendLocalDeviceTestNotification();
      setCapability(getNotificationCapability(preferences?.vapidPublicKey));
      setFeedback({ ok: res.ok, text: res.message });
    } finally {
      setTestingLocal(false);
    }
  };

  const resolvedVapid = getVapidKey(preferences?.vapidPublicKey);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold text-[#F5F1EE]">Central de Notificações</h2>
        <p className="text-xs text-[#A39A94] mt-1">
          Configure os intervalos de lembrete, ative alertas no navegador/PWA e conecte seus dispositivos ao Firebase Cloud Messaging.
        </p>
      </div>

      {/* Device Activation & Permission Panel */}
      <section className="bg-[#241A16] border border-[#30251F] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F1EE]">
              <BellRing className="w-4 h-4 text-[#F15A24]" />
              <span>Ativar Notificações e Push neste Dispositivo</span>
            </div>
            <p className="text-xs text-[#A39A94]">
              Permissão do navegador:{' '}
              <strong className="text-[#F5F1EE]">
                {capability.permission === 'granted'
                  ? 'Ativada (lembretes com app aberto ativos)'
                  : capability.permission === 'denied'
                    ? 'Bloqueada no navegador'
                    : capability.permission === 'unsupported'
                      ? 'Não suportada neste navegador'
                      : 'Aguardando autorização'}
              </strong>
              {' · '}
              <span>
                FCM Web Push: {resolvedVapid ? 'Chave VAPID configurada' : 'Aguardando chave VAPID'}
              </span>
            </p>
          </div>

          <button
            type="button"
            disabled={testingLocal || !capability.supported}
            onClick={handleLocalTest}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#11100F] hover:bg-[#17120F] border border-[#30251F] text-xs font-semibold text-[#F5F1EE] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Send className="w-3.5 h-3.5 text-[#FF7B42]" />
            {testingLocal ? 'Disparando...' : 'Testar Notificação neste Dispositivo'}
          </button>
        </div>

        {capability.requiresIOSInstall && (
          <div className="p-4 rounded-xl bg-[#11100F] border border-[#F15A24]/50 text-xs text-[#FF9A62] space-y-1">
            <p className="font-semibold text-[#F5F1EE]">Atenção para iPhone / iPad</p>
            <p>
              No iOS 16.4+, notificações Web Push funcionam exclusivamente quando o Lucre Code é instalado na{' '}
              <strong className="text-[#F5F1EE]">Tela de Início via Safari</strong> (Compartilhar → Adicionar à Tela de Início) e aberto pelo ícone do aplicativo.
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            maxLength={80}
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            placeholder="Nome deste dispositivo (ex.: MacBook Pro, iPhone)"
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE]"
          />
          <button
            type="button"
            disabled={registering || !capability.supported}
            onClick={handleRegisterDevice}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F15A24] to-[#FF7B42] hover:brightness-110 disabled:opacity-50 text-sm font-semibold text-[#F5F1EE] transition-all cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-4 h-4" />
            {registering ? 'Registrando...' : 'Autorizar e Registrar Dispositivo'}
          </button>
        </div>

        {/* Optional VAPID public key configuration directly in-app */}
        <div className="pt-4 border-t border-[#30251F] space-y-2.5">
          <label className="flex items-center gap-2 text-xs font-medium text-[#A39A94]">
            <KeyRound className="w-3.5 h-3.5 text-[#F15A24]" />
            <span>
              Chave Pública VAPID do Firebase Console (para Push em 2º plano com navegador fechado)
            </span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              maxLength={200}
              value={vapidInput}
              onChange={(e) => setVapidInput(e.target.value)}
              placeholder="Cole aqui o par de chaves Web Push gerado em Cloud Messaging..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-xs font-mono text-[#F5F1EE] placeholder:text-[#A39A94]/50"
            />
            <button
              type="button"
              disabled={savingVapid}
              onClick={handleSaveVapid}
              className="px-4 py-2 rounded-xl bg-[#11100F] hover:bg-[#17120F] border border-[#30251F] text-xs font-semibold text-[#F5F1EE] transition-colors cursor-pointer whitespace-nowrap"
            >
              {savingVapid ? 'Salvando...' : 'Salvar Chave VAPID'}
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-xs ${
              feedback.ok
                ? 'bg-[#11100F] border-[#30251F] text-[#F5F1EE]'
                : 'bg-[#11100F] border-[#F15A24]/50 text-[#FF9A62]'
            }`}
          >
            {feedback.ok ? (
              <CheckCircle2 className="w-4 h-4 text-[#F15A24] shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#FF7B42] shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p>{feedback.text}</p>
              {!resolvedVapid && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="text-[#FF7B42] underline cursor-pointer"
                >
                  Ver guia completo de publicação em Configurações
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Reminder Intervals */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h3 className="text-base font-semibold text-[#F5F1EE]">Lembretes automáticos</h3>
            {prefSavedMsg && (
              <span className="text-xs text-[#FF9A62]">{prefSavedMsg}</span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={savingPref !== null}
              onClick={() => applyPreset('all')}
              className="px-3 py-1.5 rounded-lg bg-[#17120F] hover:bg-[#241A16] border border-[#30251F] text-xs font-medium text-[#F5F1EE] cursor-pointer"
            >
              Ativar todos
            </button>
            <button
              type="button"
              disabled={savingPref !== null}
              onClick={() => applyPreset('essential')}
              className="px-3 py-1.5 rounded-lg bg-[#17120F] hover:bg-[#241A16] border border-[#30251F] text-xs font-medium text-[#A39A94] hover:text-[#F5F1EE] cursor-pointer"
            >
              Essenciais (1h, 15m, horário)
            </button>
            <button
              type="button"
              disabled={savingPref !== null}
              onClick={() => applyPreset('none')}
              className="px-3 py-1.5 rounded-lg bg-[#17120F] hover:bg-[#241A16] border border-[#30251F] text-xs font-medium text-[#A39A94] hover:text-[#F5F1EE] cursor-pointer"
            >
              Desativar todos
            </button>
          </div>
        </div>

        <div className="bg-[#17120F] border border-[#30251F] rounded-2xl divide-y divide-[#30251F]">
          {REMINDER_CHANNELS.map((item) => {
            const enabled = currentPrefs[item.prefKey];
            const isSaving = savingPref === item.prefKey;
            return (
              <div
                key={item.prefKey}
                className="p-4 sm:px-5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F5F1EE]">{item.title}</p>
                  <p className="text-xs text-[#A39A94] mt-0.5">{item.description}</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  disabled={isSaving}
                  onClick={() => handleTogglePreference(item.prefKey)}
                  className={`relative w-12 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                    enabled ? 'bg-[#F15A24]' : 'bg-[#30251F]'
                  }`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-[#F5F1EE] transition-transform ${
                      enabled ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Scheduled Reminders Queue */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#F5F1EE]">
              Agenda de lembretes programados ({scheduledReminders.length})
            </h3>
            <p className="text-xs text-[#A39A94] mt-0.5">
              Horários calculados automaticamente em America/Sao_Paulo conforme suas reuniões ativas e chaves acima.
            </p>
          </div>
        </div>

        {scheduledReminders.length === 0 ? (
          <div className="bg-[#17120F] border border-[#30251F] rounded-2xl p-6 text-sm text-[#A39A94]">
            Nenhum lembrete futuro programado. Crie ou reative reuniões e habilite os intervalos desejados acima.
          </div>
        ) : (
          <div className="bg-[#17120F] border border-[#30251F] rounded-2xl divide-y divide-[#30251F]">
            {scheduledReminders.map((rem) => (
              <button
                key={rem.idempotencyKey}
                type="button"
                onClick={() => onSelectMeeting(rem.meeting)}
                className="w-full p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-[#11100F] transition-colors cursor-pointer"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <Clock className="w-4 h-4 text-[#F15A24] shrink-0 mt-0.5 sm:mt-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F5F1EE] truncate">
                      {rem.meeting.contactName}
                      {rem.meeting.companyName ? ` · ${rem.meeting.companyName}` : ''}
                    </p>
                    <p className="text-xs text-[#A39A94]">
                      {rem.label} · Reunião às{' '}
                      <span className="font-mono tabular-nums">{rem.meeting.startTime}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 pl-7 sm:pl-0 shrink-0 text-xs">
                  <span className="font-mono tabular-nums text-[#FF9A62]">
                    Disparo: {formatScheduledTimeLabel(rem.scheduledUtcMs)}
                  </span>
                  <span className="text-[#A39A94]">
                    {rem.status === 'sent_server'
                      ? 'Enviado (FCM)'
                      : rem.status === 'sent_local'
                        ? 'Notificado'
                        : rem.status === 'due'
                          ? 'No horário'
                          : 'Agendado'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Registered Devices */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-[#F5F1EE]">
          Dispositivos registrados ({devices.length})
        </h3>
        {devices.length === 0 ? (
          <div className="bg-[#17120F] border border-[#30251F] rounded-2xl p-6 text-sm text-[#A39A94]">
            Nenhum dispositivo registrado ainda para Push em 2º plano. Use o botão acima no seu Mac, iPhone ou Android após salvar a chave VAPID.
          </div>
        ) : (
          <div className="bg-[#17120F] border border-[#30251F] rounded-2xl divide-y divide-[#30251F]">
            {devices.map((dev) => (
              <div
                key={dev.id}
                className="p-4 sm:px-5 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {dev.platform === 'iPhone' || dev.platform === 'Android' ? (
                    <Smartphone className="w-4 h-4 text-[#FF7B42] shrink-0" />
                  ) : (
                    <Laptop className="w-4 h-4 text-[#FF7B42] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F5F1EE] truncate">
                      {dev.deviceName}
                    </p>
                    <p className="text-xs text-[#A39A94]">
                      {dev.platform} · {dev.isActive ? 'Ativo' : 'Inativo'} · Atualizado em{' '}
                      <span className="font-mono tabular-nums">
                        {formatTimestampSaoPaulo(dev.updatedAt)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleNotificationDevice(dev.id, !dev.isActive)}
                    className="px-3 py-1.5 rounded-lg bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-xs font-medium text-[#F5F1EE] cursor-pointer"
                  >
                    {dev.isActive ? 'Pausar' : 'Reativar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeNotificationDevice(dev.id)}
                    className="p-2 rounded-lg bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-[#A39A94] hover:text-[#FF7B42] cursor-pointer"
                    aria-label="Remover dispositivo"
                    title="Remover dispositivo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Real Server Dispatch History */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-[#F5F1EE]">Histórico de disparos do servidor</h3>
        {logs.length === 0 ? (
          <div className="bg-[#17120F] border border-[#30251F] rounded-2xl p-6 text-sm text-[#A39A94]">
            Nenhum disparo registrado pelo servidor até o momento. Os envios automáticos do Cloud Scheduler aparecerão aqui com horário de São Paulo e status de entrega ao FCM.
          </div>
        ) : (
          <div className="bg-[#17120F] border border-[#30251F] rounded-2xl divide-y divide-[#30251F]">
            {logs.map((log) => (
              <div
                key={log.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-medium text-[#F5F1EE]">
                    Lembrete {log.reminderType} · Status: {log.deliveryStatus}
                  </p>
                  <p className="text-[#A39A94] truncate">
                    Reunião {log.meetingId} · Sucessos: {log.successCount ?? 0} · Falhas:{' '}
                    {log.failureCount ?? 0}
                    {log.errorSummary ? ` · ${log.errorSummary}` : ''}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-[#A39A94] shrink-0">
                  {formatTimestampSaoPaulo(log.sentAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
