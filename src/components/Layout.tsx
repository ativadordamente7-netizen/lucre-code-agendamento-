import React, { useState } from 'react';
import {
  Bell,
  CalendarDays,
  History,
  LayoutDashboard,
  ListChecks,
  Menu,
  Plus,
  Settings,
  WifiOff,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { NavSection } from '../types/agenda';
import { getNowInSaoPaulo } from '../utils/dateTime';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { PWAInstallButton } from './PWAInstallButton';

interface LayoutProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onNewMeeting: () => void;
  user: User;
  notificationCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'agenda', label: 'Minha Agenda', icon: CalendarDays },
  { id: 'meetings', label: 'Reuniões', icon: ListChecks },
  { id: 'history', label: 'Histórico', icon: History },
  { id: 'notifications', label: 'Notificações', icon: Bell },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export const Layout: React.FC<LayoutProps> = ({
  activeSection,
  onNavigate,
  onNewMeeting,
  user,
  notificationCount,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isOnline = useOnlineStatus();
  const nowSP = getNowInSaoPaulo();

  const initials = (user.displayName || user.email || 'LC')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const handleSelectNav = (id: NavSection) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-[#F5F1EE] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col bg-[#171412] border-r border-[#30251F] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-[#30251F] flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#0B0B0B] border border-[#30251F] flex items-center justify-center shrink-0">
            <svg viewBox="0 0 64 64" className="w-6 h-6" fill="none" aria-hidden="true">
              <circle cx="32" cy="32" r="21" stroke="#30251F" strokeWidth="3" />
              <path d="M32 11 A21 21 0 0 1 53 32" stroke="#F15A24" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M25 20 V41 H41" stroke="#F5F1EE" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="45" cy="19" r="3" fill="#FF7B42" />
            </svg>
          </div>
          <div className="min-w-0">
            <span className="block text-sm font-bold tracking-tight text-[#F5F1EE] whitespace-nowrap">
              LUCRE CODE
            </span>
            <span className="block text-[11px] text-[#A39A94] truncate">Agenda Inteligente</span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#241A16] text-[#F5F1EE] border border-[#30251F]'
                    : 'text-[#A39A94] hover:text-[#F5F1EE] hover:bg-[#17120F] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-[#F15A24]' : 'text-[#A39A94]'}`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'notifications' && notificationCount > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-[#FF7B42]">
                    {notificationCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#30251F] space-y-3">
          <PWAInstallButton compact />
          <div className="flex items-center gap-2.5 pt-1">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Perfil'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full border border-[#30251F] object-cover shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#241A16] border border-[#30251F] flex items-center justify-center text-xs font-semibold text-[#FF9A62] shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#F5F1EE] truncate">
                {user.displayName || 'Proprietário'}
              </p>
              <p className="text-[11px] text-[#A39A94] truncate">{user.email}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-[#11100F]/95 backdrop-blur-md border-b border-[#30251F] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#A39A94] hover:text-[#F5F1EE] hover:bg-[#171412] transition-colors cursor-pointer"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3 min-w-0">
              <span className="lg:hidden text-sm font-bold tracking-tight text-[#F5F1EE] whitespace-nowrap">
                LUCRE CODE
              </span>
              <span className="hidden lg:inline text-sm font-semibold text-[#F5F1EE] whitespace-nowrap">
                LUCRE CODE
              </span>
              <span className="hidden sm:inline text-[#30251F]" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline text-xs text-[#A39A94] tabular-nums truncate">
                {nowSP.formattedHeaderDate}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {!isOnline && (
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-[#FF9A62] whitespace-nowrap">
                <WifiOff className="w-3.5 h-3.5" />
                Modo offline
              </span>
            )}

            <button
              type="button"
              onClick={() => handleSelectNav('notifications')}
              className="relative p-2.5 rounded-xl bg-[#17120F] hover:bg-[#241A16] border border-[#30251F] text-[#A39A94] hover:text-[#F5F1EE] transition-colors cursor-pointer"
              aria-label="Central de Notificações"
              title="Central de Notificações"
            >
              <Bell className="w-4 h-4" />
              {notificationCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#F15A24]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav('settings')}
              className="hidden sm:flex items-center gap-2 p-1.5 pr-3 rounded-xl bg-[#17120F] hover:bg-[#241A16] border border-[#30251F] transition-colors cursor-pointer"
              title="Configurações e Perfil"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Perfil'}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-lg object-cover shrink-0"
                />
              ) : (
                <div className="w-6 h-6 rounded-lg bg-[#241A16] flex items-center justify-center text-[11px] font-semibold text-[#FF9A62]">
                  {initials}
                </div>
              )}
              <span className="text-xs font-medium text-[#F5F1EE] max-w-[110px] truncate">
                {user.displayName?.split(' ')[0] || 'Perfil'}
              </span>
            </button>

            <button
              type="button"
              onClick={onNewMeeting}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-[#F15A24] to-[#FF7B42] hover:brightness-110 text-[#F5F1EE] text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-md shadow-[#F15A24]/15"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Nova Reunião</span>
            </button>
          </div>
        </header>

        {/* Offline Banner for Mobile */}
        {!isOnline && (
          <div className="bg-[#241A16] border-b border-[#30251F] px-4 py-2 text-xs text-[#FF9A62] flex items-center justify-center gap-2">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Sem conexão no momento. Alterações serão sincronizadas ao reconectar.</span>
          </div>
        )}

        {/* Page Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Compact Bottom Navigation (<= 15% viewport height) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#171412]/95 backdrop-blur-md border-t border-[#30251F] px-2 py-1.5 flex items-center justify-around"
        aria-label="Navegação móvel"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-lg min-w-[56px] transition-colors cursor-pointer ${
                active ? 'text-[#FF7B42]' : 'text-[#A39A94]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium whitespace-nowrap">
                {item.id === 'agenda'
                  ? 'Agenda'
                  : item.id === 'notifications'
                    ? 'Alertas'
                    : item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Slide-Over Drawer for full navigation */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] bg-[#171412] border-r border-[#30251F] h-full flex flex-col p-4 z-10">
            <div className="flex items-center justify-between pb-4 border-b border-[#30251F]">
              <div>
                <p className="text-sm font-bold text-[#F5F1EE]">LUCRE CODE</p>
                <p className="text-xs text-[#A39A94]">{nowSP.formattedDateBR} · São Paulo</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-[#A39A94] hover:text-[#F5F1EE] hover:bg-[#241A16] cursor-pointer"
                aria-label="Fechar menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#241A16] text-[#F5F1EE] border border-[#30251F]'
                        : 'text-[#A39A94] hover:text-[#F5F1EE]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-[#F15A24]' : 'text-[#A39A94]'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-[#30251F] space-y-3">
              <PWAInstallButton compact />
              <div className="text-xs text-[#A39A94] truncate">{user.email}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
