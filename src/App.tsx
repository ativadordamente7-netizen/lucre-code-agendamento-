import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendEmailVerification,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signOut,
  type User,
} from 'firebase/auth';
import { Bell, CheckCircle2, X } from 'lucide-react';
import { auth, testFirestoreConnection } from './lib/firebase';
import {
  OWNER_EMAIL,
  type Meeting,
  type MeetingFormData,
  type MeetingStatus,
  type NavSection,
  type NotificationDevice,
  type NotificationLog,
  type NotificationPreferences,
} from './types/agenda';
import {
  createMeeting,
  deleteMeeting,
  ensureNotificationPreferences,
  ensureUserProfile,
  subscribeMeetings,
  subscribeNotificationDevices,
  subscribeNotificationLogs,
  subscribeNotificationPreferences,
  updateMeeting,
  updateMeetingStatus,
} from './services/agendaService';
import {
  getVapidKey,
  showDeviceNotification,
  subscribeForegroundMessages,
  syncPushTokenIfGranted,
} from './services/messagingService';
import { useReminderMonitor } from './hooks/useReminderMonitor';
import { LoginScreen } from './components/LoginScreen';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { CalendarView } from './components/CalendarView';
import { MeetingsListView } from './components/MeetingsListView';
import { NotificationsCenterView } from './components/NotificationsCenterView';
import { SettingsView } from './components/SettingsView';
import { MeetingModal } from './components/MeetingModal';
import { MeetingDetailsModal } from './components/MeetingDetailsModal';

interface ToastMessage {
  id: number;
  title: string;
  body?: string;
  meetingId?: string;
}

function formatFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'Este link de acesso expirou ou já foi usado. Peça um novo link na tela de login.';
    case 'auth/operation-not-allowed':
      return 'O provedor E-mail/Senha ainda não foi ativado no Firebase Console. Ative-o em Authentication → Sign-in method → E-mail/senha.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha incorretos. Confira os dados ou use "1º Acesso" / "Esqueci senha".';
    case 'auth/email-already-in-use':
      return 'Esta conta já existe no Firebase. Use a aba "Entrar" ou "Esqueci senha".';
    case 'auth/weak-password':
      return 'A senha é muito fraca. Utilize pelo menos 8 caracteres.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
    case 'auth/popup-closed-by-user':
      return 'Janela de login do Google fechada antes da conclusão.';
    case 'auth/unauthorized-domain':
      return 'Este domínio ainda não está autorizado para login com Google no Firebase Console (Authentication → Settings → Domínios autorizados). Use E-mail e Senha ou adicione este domínio.';
    case 'auth/network-request-failed':
      return 'Falha de conexão ao tentar autenticar no Firebase. Verifique sua internet.';
    default:
      return err instanceof Error ? err.message : 'Não foi possível concluir a autenticação.';
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [authVersion, setAuthVersion] = useState(0);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [meetingsLoading, setMeetingsLoading] = useState(true);
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [devices, setDevices] = useState<NotificationDevice[]>([]);
  const [devicesLoaded, setDevicesLoaded] = useState(false);
  const [logs, setLogs] = useState<NotificationLog[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'reschedule'>('create');
  const [editingMeeting, setEditingMeeting] = useState<Meeting | null>(null);
  const [prefillDate, setPrefillDate] = useState<string | undefined>(undefined);
  const [prefillStartTime, setPrefillStartTime] = useState<string | undefined>(undefined);

  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('meetingId');
  });

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((title: string, body?: string, meetingId?: string) => {
    setToast({ id: Date.now(), title, body, meetingId });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const isEmailOwner = useMemo(() => {
    if (!user) return false;
    return (user.email || '').toLowerCase() === OWNER_EMAIL.toLowerCase();
  }, [user, authVersion]);

  const isAuthorizedOwner = useMemo(() => {
    if (!user) return false;
    return Boolean(user.emailVerified) && isEmailOwner;
  }, [user, isEmailOwner, authVersion]);

  const connectionCheckedRef = useRef(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || connectionCheckedRef.current) return;
    const timer = setTimeout(() => {
      connectionCheckedRef.current = true;
      void testFirestoreConnection();
    }, 600);
    return () => clearTimeout(timer);
  }, [authReady]);

  useEffect(() => {
    if (!user || !isAuthorizedOwner) {
      setMeetings([]);
      setPreferences(null);
      setDevices([]);
      setDevicesLoaded(false);
      setLogs([]);
      setMeetingsLoading(false);
      return;
    }

    setMeetingsLoading(true);
    setDevicesLoaded(false);
    let active = true;

    Promise.all([
      ensureUserProfile(user),
      ensureNotificationPreferences(user.uid),
    ]).catch((err) => {
      console.error('Initialization error:', err);
    });

    const unsubMeetings = subscribeMeetings(user.uid, (data) => {
      if (!active) return;
      setMeetings(data);
      setMeetingsLoading(false);
    });
    const unsubPrefs = subscribeNotificationPreferences(user.uid, (data) => {
      if (active) setPreferences(data);
    });
    const unsubDevices = subscribeNotificationDevices(user.uid, (data) => {
      if (active) {
        setDevices(data);
        setDevicesLoaded(true);
      }
    });
    const unsubLogs = subscribeNotificationLogs(user.uid, (data) => {
      if (active) setLogs(data);
    });

    let unsubFcm = () => {};
    subscribeForegroundMessages((payload) => {
      const title = payload.notification?.title || payload.data?.title || 'LUCRE CODE — Lembrete';
      const body = payload.notification?.body || payload.data?.body || '';
      const meetingId = payload.data?.meetingId;
      showToast(title, body, meetingId);

      if (
        typeof document !== 'undefined' &&
        document.visibilityState !== 'visible' &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        void showDeviceNotification({
          title,
          body,
          meetingId,
          tag: payload.data?.idempotencyKey,
        });
      }
    }).then((fn) => {
      if (active) unsubFcm = fn;
      else fn();
    });

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'LUCRE_NOTIFICATION_CLICK' && event.data?.meetingId) {
        setSelectedMeetingId(event.data.meetingId);
      }
    };
    navigator.serviceWorker?.addEventListener('message', handleSwMessage);

    return () => {
      active = false;
      unsubMeetings();
      unsubPrefs();
      unsubDevices();
      unsubLogs();
      unsubFcm();
      navigator.serviceWorker?.removeEventListener('message', handleSwMessage);
    };
  }, [user, isAuthorizedOwner, showToast]);

  const selectedMeeting = useMemo(
    () => meetings.find((m) => m.id === selectedMeetingId) || null,
    [meetings, selectedMeetingId]
  );

  const pendingNotificationsCount = useMemo(() => {
    const permissionMissing =
      typeof Notification !== 'undefined' && Notification.permission !== 'granted';
    const activeDevices = devices.filter((d) => d.isActive).length;
    return permissionMissing || activeDevices === 0 ? 1 : 0;
  }, [devices]);

  const syncedVapidRef = useRef<string>('');
  useEffect(() => {
    if (!user || !isAuthorizedOwner || !devicesLoaded) {
      if (!user || !isAuthorizedOwner) {
        syncedVapidRef.current = '';
      }
      return;
    }
    const vapidKey = getVapidKey(preferences?.vapidPublicKey);
    if (!vapidKey) return;

    const syncKey = `${user.uid}:${vapidKey}`;
    if (syncedVapidRef.current === syncKey) return;
    syncedVapidRef.current = syncKey;

    void syncPushTokenIfGranted({
      userId: user.uid,
      existingDevices: devices,
      vapidPublicKeyOverride: vapidKey,
    });
  }, [user, isAuthorizedOwner, devicesLoaded, preferences?.vapidPublicKey, devices]);

  useReminderMonitor({
    enabled: Boolean(user && isAuthorizedOwner),
    meetings,
    preferences,
    logs,
    onInAppAlert: showToast,
  });

  const EMAIL_LINK_STORAGE_KEY = 'lucre-email-for-signin';

  // Conclui o login quando o usuário volta pelo link enviado ao e-mail
  useEffect(() => {
    if (!isSignInWithEmailLink(auth, window.location.href)) return;
    const savedEmail = window.localStorage.getItem(EMAIL_LINK_STORAGE_KEY);
    const email = savedEmail || window.prompt('Confirme o e-mail usado para o login:') || '';
    if (!email.trim()) return;
    signInWithEmailLink(auth, email.trim().toLowerCase(), window.location.href)
      .then(() => {
        window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
        window.history.replaceState({}, '', window.location.pathname);
      })
      .catch((err) => setAuthError(formatFirebaseAuthError(err)));
  }, []);

  const handleSendEmailLink = async (email: string) => {
    setAuthError(null);
    setAuthSuccess(null);
    const normalized = email.trim().toLowerCase();
    if (normalized !== OWNER_EMAIL.toLowerCase()) {
      setAuthError(`O acesso administrativo é exclusivo para ${OWNER_EMAIL}.`);
      return;
    }
    try {
      await sendSignInLinkToEmail(auth, normalized, {
        url: window.location.origin + window.location.pathname,
        handleCodeInApp: true,
      });
      window.localStorage.setItem(EMAIL_LINK_STORAGE_KEY, normalized);
      setAuthSuccess(
        `Link de acesso enviado para ${normalized}. Abra o e-mail e clique no link (confira a caixa de Spam).`
      );
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    setAuthSuccess(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setAuthSuccess(
        `Link de verificação reenviado para ${auth.currentUser.email}. Verifique sua caixa de entrada e spam.`
      );
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    }
  };

  const handleReloadVerification = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    setAuthSuccess(null);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      setUser(auth.currentUser);
      setAuthVersion((v) => v + 1);
      if (!auth.currentUser.emailVerified) {
        setAuthError(
          'Seu e-mail ainda consta como não verificado. Clique no link enviado ao seu e-mail e tente novamente.'
        );
      }
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    }
  };

  const handleLogout = async () => {
    setAuthError(null);
    setAuthSuccess(null);
    await signOut(auth);
    setActiveSection('dashboard');
    setSelectedMeetingId(null);
  };

  const openCreateModal = (dateStr?: string, startTime?: string) => {
    setModalMode('create');
    setEditingMeeting(null);
    setPrefillDate(dateStr);
    setPrefillStartTime(startTime);
    setModalOpen(true);
  };

  const openEditModal = (meeting: Meeting) => {
    setModalMode('edit');
    setEditingMeeting(meeting);
    setPrefillDate(undefined);
    setPrefillStartTime(undefined);
    setModalOpen(true);
  };

  const openRescheduleModal = (meeting: Meeting) => {
    setModalMode('reschedule');
    setEditingMeeting(meeting);
    setPrefillDate(undefined);
    setPrefillStartTime(undefined);
    setModalOpen(true);
  };

  const handleSaveMeeting = async (data: MeetingFormData, existing?: Meeting | null) => {
    if (!user) return;
    if (existing) {
      await updateMeeting(existing, data, modalMode === 'reschedule');
      showToast(
        modalMode === 'reschedule' ? 'Reunião reagendada' : 'Reunião atualizada',
        modalMode === 'reschedule'
          ? 'Os lembretes automáticos foram recalculados para o novo horário.'
          : `${data.contactName} salvo com sucesso.`
      );
    } else {
      await createMeeting(user.uid, data);
      showToast('Reunião agendada', `${data.contactName} às ${data.startTime}.`);
    }
  };

  const handleStatusChange = async (meetingId: string, status: MeetingStatus) => {
    await updateMeetingStatus(meetingId, status);
    showToast('Status atualizado', `Reunião marcada como "${status}".`);
  };

  const handleDeleteMeeting = async (meetingId: string) => {
    await deleteMeeting(meetingId);
    showToast('Reunião excluída', 'Compromisso removido e lembretes cancelados.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0B0B] text-[#F5F1EE] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#30251F] border-t-[#F15A24] animate-spin mx-auto" />
          <p className="text-xs text-[#A39A94]">Carregando LUCRE CODE...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onSendEmailLink={handleSendEmailLink}
        authError={authError}
        authSuccess={authSuccess}
      />
    );
  }

  if (!isEmailOwner) {
    return (
      <LoginScreen
        onSendEmailLink={handleSendEmailLink}
        unauthorizedEmail={user.email}
        onLogout={handleLogout}
      />
    );
  }

  if (!user.emailVerified) {
    return (
      <LoginScreen
        onSendEmailLink={handleSendEmailLink}
        unverifiedOwnerEmail={user.email}
        onResendVerification={handleResendVerification}
        onReloadVerification={handleReloadVerification}
        onLogout={handleLogout}
        authError={authError}
        authSuccess={authSuccess}
      />
    );
  }

  return (
    <Layout
      activeSection={activeSection}
      onNavigate={setActiveSection}
      onNewMeeting={() => openCreateModal()}
      user={user}
      notificationCount={pendingNotificationsCount}
    >
      {activeSection === 'dashboard' && (
        <DashboardView
          meetings={meetings}
          loading={meetingsLoading}
          onNewMeeting={() => openCreateModal()}
          onSelectMeeting={(m) => setSelectedMeetingId(m.id)}
          onOpenCalendar={() => setActiveSection('agenda')}
        />
      )}

      {activeSection === 'agenda' && (
        <CalendarView
          meetings={meetings}
          onSelectMeeting={(m) => setSelectedMeetingId(m.id)}
          onQuickSchedule={(dateStr, timeStr) => openCreateModal(dateStr, timeStr)}
        />
      )}

      {activeSection === 'meetings' && (
        <MeetingsListView
          mode="meetings"
          meetings={meetings}
          onSelectMeeting={(m) => setSelectedMeetingId(m.id)}
          onEditMeeting={openEditModal}
          onRescheduleMeeting={openRescheduleModal}
          onNewMeeting={() => openCreateModal()}
        />
      )}

      {activeSection === 'history' && (
        <MeetingsListView
          mode="history"
          meetings={meetings}
          onSelectMeeting={(m) => setSelectedMeetingId(m.id)}
          onEditMeeting={openEditModal}
          onRescheduleMeeting={openRescheduleModal}
          onNewMeeting={() => openCreateModal()}
        />
      )}

      {activeSection === 'notifications' && (
        <NotificationsCenterView
          userId={user.uid}
          meetings={meetings}
          preferences={preferences}
          devices={devices}
          logs={logs}
          onSelectMeeting={(m) => setSelectedMeetingId(m.id)}
          onOpenSettings={() => setActiveSection('settings')}
        />
      )}

      {activeSection === 'settings' && (
        <SettingsView
          user={user}
          preferences={preferences}
          devices={devices}
          onOpenNotificationsCenter={() => setActiveSection('notifications')}
          onAccountUpdated={() => {
            setUser(auth.currentUser);
            setAuthVersion((v) => v + 1);
          }}
          onLogout={handleLogout}
        />
      )}

      <MeetingModal
        isOpen={modalOpen}
        mode={modalMode}
        initialMeeting={editingMeeting}
        prefillDate={prefillDate}
        prefillStartTime={prefillStartTime}
        existingMeetings={meetings}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveMeeting}
      />

      <MeetingDetailsModal
        meeting={selectedMeeting}
        onClose={() => {
          setSelectedMeetingId(null);
          if (window.location.search.includes('meetingId=')) {
            window.history.replaceState({}, '', window.location.pathname);
          }
        }}
        onEdit={openEditModal}
        onReschedule={openRescheduleModal}
        onStatusChange={handleStatusChange}
        onDelete={handleDeleteMeeting}
      />

      {toast && (
        <div
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 max-w-sm w-[calc(100vw-2rem)] bg-[#241A16] border border-[#F15A24]/60 rounded-2xl p-4 shadow-2xl flex items-start gap-3"
          role="status"
        >
          {toast.meetingId ? (
            <Bell className="w-4 h-4 text-[#FF7B42] shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#F15A24] shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-[#F5F1EE]">{toast.title}</p>
            {toast.body && <p className="text-xs text-[#A39A94] mt-0.5">{toast.body}</p>}
            {toast.meetingId && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMeetingId(toast.meetingId!);
                  setToast(null);
                }}
                className="mt-2 text-xs font-semibold text-[#FF7B42] hover:underline cursor-pointer"
              >
                Abrir detalhes da reunião
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="p-1 text-[#A39A94] hover:text-[#F5F1EE] cursor-pointer"
            aria-label="Fechar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </Layout>
  );
}
