import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Globe,
  LogOut,
  Send,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { NotificationDevice, NotificationPreferences } from '../types/agenda';
import {
  getNotificationCapability,
  sendLocalDeviceTestNotification,
  sendServerTestNotification,
} from '../services/messagingService';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  user: User;
  preferences: NotificationPreferences | null;
  devices: NotificationDevice[];
  onOpenNotificationsCenter: () => void;
  onAccountUpdated?: () => void;
  onLogout: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  preferences,
  devices,
  onOpenNotificationsCenter,
  onAccountUpdated,
  onLogout,
}) => {
  const [testingServer, setTestingServer] = useState(false);
  const [testingLocal, setTestingLocal] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; text: string } | null>(null);


  const capability = getNotificationCapability(preferences?.vapidPublicKey);

  const providerLabel = 'Login por link no e-mail · Acesso exclusivo';

  const handleServerTestNotification = async () => {
    setTestingServer(true);
    setTestFeedback(null);
    try {
      const res = await sendServerTestNotification();
      setTestFeedback({ ok: res.ok, text: res.message });
    } finally {
      setTestingServer(false);
    }
  };

  const handleLocalTestNotification = async () => {
    setTestingLocal(true);
    setTestFeedback(null);
    try {
      const res = await sendLocalDeviceTestNotification();
      setTestFeedback({ ok: res.ok, text: res.message });
    } finally {
      setTestingLocal(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-[#F5F1EE]">Configurações</h2>
        <p className="text-xs text-[#A39A94] mt-1">
          Perfil privado, segurança de acesso, fuso horário, permissões de notificação e instalação PWA.
        </p>
      </div>

      {/* Profile & Account */}
      <section className="bg-[#17120F] border border-[#30251F] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Perfil'}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-2xl border border-[#30251F] object-cover shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-[#241A16] border border-[#30251F] flex items-center justify-center text-lg font-bold text-[#FF7B42] shrink-0">
                {(user.displayName || user.email || 'LC')[0]?.toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-[#F5F1EE] truncate">
                {user.displayName || 'Proprietário Lucre Code'}
              </h3>
              <p className="text-sm text-[#A39A94] truncate">{user.email}</p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#FF9A62]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{providerLabel}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#241A16] hover:bg-[#30251F] border border-[#30251F] text-sm font-medium text-[#F5F1EE] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <LogOut className="w-4 h-4 text-[#FF7B42]" />
            Sair da conta
          </button>
        </div>

        <div className="pt-4 border-t border-[#30251F] flex flex-wrap items-center gap-6 text-xs text-[#A39A94]">
          <span className="inline-flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#F15A24]" />
            Fuso horário: <strong className="text-[#F5F1EE]">America/Sao_Paulo (24h · DD/MM/AAAA)</strong>
          </span>
          <span className="inline-flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#F15A24]" />
            Dispositivos ativos:{' '}
            <strong className="font-mono tabular-nums text-[#F5F1EE]">
              {devices.filter((d) => d.isActive).length}
            </strong>
          </span>
        </div>
      </section>

      {/* Notifications Test & Permission Guide */}
      <section className="bg-[#17120F] border border-[#30251F] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#F5F1EE] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#F15A24]" />
              Notificações e Testes Reais
            </h3>
            <p className="text-xs text-[#A39A94] mt-1">
              Estado da permissão:{' '}
              <strong className="text-[#F5F1EE]">
                {capability.permission === 'granted'
                  ? 'Ativadas (granted)'
                  : capability.permission === 'denied'
                    ? 'Bloqueadas (denied)'
                    : capability.permission === 'unsupported'
                      ? 'Indisponível neste navegador'
                      : 'Ainda não solicitada (default)'}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onOpenNotificationsCenter}
              className="px-4 py-2.5 rounded-xl bg-[#241A16] hover:bg-[#30251F] border border-[#30251F] text-xs font-semibold text-[#F5F1EE] transition-colors cursor-pointer"
            >
              Preferências e Dispositivos
            </button>
            <button
              type="button"
              disabled={testingLocal || !capability.supported}
              onClick={handleLocalTestNotification}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#241A16] hover:bg-[#30251F] disabled:opacity-50 border border-[#30251F] text-xs font-semibold text-[#F5F1EE] transition-colors cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-[#FF7B42]" />
              {testingLocal ? 'Testando...' : 'Testar neste Dispositivo'}
            </button>
            <button
              type="button"
              disabled={testingServer}
              onClick={handleServerTestNotification}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F15A24] to-[#FF7B42] hover:brightness-110 disabled:opacity-50 text-xs font-semibold text-[#F5F1EE] transition-all cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {testingServer ? 'Enviando...' : 'ENVIAR NOTIFICAÇÃO DE TESTE'}
            </button>
          </div>
        </div>

        {testFeedback && (
          <div
            className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-xs ${
              testFeedback.ok
                ? 'bg-[#11100F] border-[#30251F] text-[#F5F1EE]'
                : 'bg-[#11100F] border-[#F15A24]/50 text-[#FF9A62]'
            }`}
          >
            {testFeedback.ok ? (
              <CheckCircle2 className="w-4 h-4 text-[#F15A24] shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#FF7B42] shrink-0 mt-0.5" />
            )}
            <span>{testFeedback.text}</span>
          </div>
        )}

        {capability.permission !== 'granted' && (
          <div className="bg-[#11100F] border border-[#30251F] rounded-xl p-4 space-y-2 text-xs text-[#A39A94]">
            <p className="font-semibold text-[#F5F1EE]">Como habilitar notificações caso estejam desativadas:</p>
            <p>
              • <strong className="text-[#F5F1EE]">Mac / Desktop (Chrome/Edge/Safari):</strong> clique no ícone de cadeado/ajustes ao lado do endereço URL → Notificações → Permitir.
            </p>
            <p>
              • <strong className="text-[#F5F1EE]">iPhone (iOS 16.4+):</strong> adicione o Lucre Code à Tela de Início pelo Safari, abra pelo ícone instalado e autorize em Central de Notificações.
            </p>
            <p>
              • <strong className="text-[#F5F1EE]">Android (Chrome):</strong> acesse Configurações do site → Notificações → Permitir.
            </p>
          </div>
        )}
      </section>

      {/* PWA Installation & Production Setup */}
      <section className="bg-[#17120F] border border-[#30251F] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#F5F1EE]">Instalação no Mac e Celular (PWA)</h3>
            <p className="text-xs text-[#A39A94] mt-1">
              Instale o aplicativo para acesso rápido em tela cheia e recepção de alertas Push.
            </p>
          </div>
          <PWAInstallButton />
        </div>

        <div className="pt-4 border-t border-[#30251F] space-y-2 text-xs text-[#A39A94]">
          <p className="font-semibold text-[#F5F1EE]">Checklist para Lembretes Automáticos 24/7 na Nuvem:</p>
          <p>1. Ative o plano <strong className="text-[#F5F1EE]">Blaze</strong> no Firebase Console para habilitar o Cloud Scheduler (execução a cada 1 minuto).</p>
          <p>2. Gere a chave pública <strong className="text-[#F5F1EE]">Web Push (VAPID)</strong> em Firebase Console → Cloud Messaging e salve na Central de Notificações ou em <code className="text-[#FF9A62]">VITE_FIREBASE_VAPID_KEY</code>.</p>
          <p>3. Execute <code className="text-[#FF9A62]">firebase deploy --only functions,firestore</code> e conecte o repositório à Vercel conforme <code className="text-[#FF9A62]">DEPLOY_GUIDE.md</code>.</p>
        </div>
      </section>
    </div>
  );
};
