import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Edit3,
  ExternalLink,
  MessageCircle,
  Plus,
  Search,
} from 'lucide-react';
import type { Meeting, MeetingFilter } from '../types/agenda';
import {
  addDaysToDateStr,
  formatDateBR,
  formatWhatsAppUrl,
  getNowInSaoPaulo,
  getWeekDateRange,
  isSafeHttpUrl,
} from '../utils/dateTime';

interface MeetingsListViewProps {
  mode: 'meetings' | 'history';
  meetings: Meeting[];
  onSelectMeeting: (meeting: Meeting) => void;
  onEditMeeting: (meeting: Meeting) => void;
  onRescheduleMeeting: (meeting: Meeting) => void;
  onNewMeeting: () => void;
}

const FILTER_OPTIONS: Array<{ id: MeetingFilter; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'today', label: 'Hoje' },
  { id: 'tomorrow', label: 'Amanhã' },
  { id: 'week', label: 'Esta semana' },
  { id: 'upcoming', label: 'Próximas' },
  { id: 'realizada', label: 'Realizadas' },
  { id: 'cancelada', label: 'Canceladas' },
  { id: 'nao_compareceu', label: 'Não compareceu' },
];

const HISTORY_FILTERS: Array<{ id: MeetingFilter; label: string }> = [
  { id: 'realizada', label: 'Realizadas' },
  { id: 'cancelada', label: 'Canceladas' },
  { id: 'nao_compareceu', label: 'Não compareceu' },
  { id: 'all', label: 'Todas' },
];

export const MeetingsListView: React.FC<MeetingsListViewProps> = ({
  mode,
  meetings,
  onSelectMeeting,
  onEditMeeting,
  onRescheduleMeeting,
  onNewMeeting,
}) => {
  const [filter, setFilter] = useState<MeetingFilter>(
    mode === 'history' ? 'realizada' : 'all'
  );
  const [search, setSearch] = useState('');

  const nowSP = getNowInSaoPaulo();
  const tomorrowStr = addDaysToDateStr(nowSP.dateStr, 1);
  const weekRange = getWeekDateRange(nowSP.dateStr);

  const filteredMeetings = useMemo(() => {
    const query = search.trim().toLowerCase();

    const base = meetings.filter((m) => {
      if (mode === 'history' && filter === 'all') {
        if (m.status !== 'Realizada' && m.status !== 'Cancelada' && m.status !== 'Não compareceu') {
          return false;
        }
      }

      switch (filter) {
        case 'today':
          if (m.meetingDate !== nowSP.dateStr) return false;
          break;
        case 'tomorrow':
          if (m.meetingDate !== tomorrowStr) return false;
          break;
        case 'week':
          if (m.meetingDate < weekRange.start || m.meetingDate > weekRange.end) return false;
          break;
        case 'upcoming':
          if (
            m.meetingDate < nowSP.dateStr ||
            (m.meetingDate === nowSP.dateStr && m.endTime < nowSP.timeStr) ||
            m.status === 'Cancelada' ||
            m.status === 'Realizada' ||
            m.status === 'Não compareceu'
          ) {
            return false;
          }
          break;
        case 'realizada':
          if (m.status !== 'Realizada') return false;
          break;
        case 'cancelada':
          if (m.status !== 'Cancelada') return false;
          break;
        case 'nao_compareceu':
          if (m.status !== 'Não compareceu') return false;
          break;
        case 'all':
        default:
          break;
      }

      if (query) {
        const hay = `${m.contactName} ${m.companyName}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }

      return true;
    });

    if (mode === 'history') {
      return [...base].sort((a, b) =>
        `${b.meetingDate} ${b.startTime}`.localeCompare(`${a.meetingDate} ${a.startTime}`)
      );
    }
    return base;
  }, [meetings, filter, search, mode, nowSP.dateStr, nowSP.timeStr, tomorrowStr, weekRange.start, weekRange.end]);

  const activeFilters = mode === 'history' ? HISTORY_FILTERS : FILTER_OPTIONS;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#F5F1EE]">
            {mode === 'history' ? 'Histórico de Reuniões' : 'Todas as Reuniões'}
          </h2>
          <p className="text-xs text-[#A39A94] mt-1">
            {mode === 'history'
              ? 'Registro de reuniões realizadas, canceladas e não comparecimentos.'
              : 'Gerencie, edite, reagende e acompanhe seus compromissos.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onNewMeeting}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F15A24] to-[#FF7B42] hover:brightness-110 text-sm font-semibold text-[#F5F1EE] transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Nova Reunião
        </button>
      </div>

      {/* Search & Filters */}
      <div className="bg-[#17120F] border border-[#30251F] rounded-2xl p-4 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#A39A94] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por nome do contato ou empresa..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE] placeholder:text-[#A39A94]/60"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {activeFilters.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                filter === opt.id
                  ? 'bg-[#241A16] border-[#F15A24] text-[#FF9A62]'
                  : 'bg-[#11100F] border-[#30251F] text-[#A39A94] hover:text-[#F5F1EE]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table / List */}
      {filteredMeetings.length === 0 ? (
        <div className="bg-[#17120F] border border-[#30251F] rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm font-medium text-[#F5F1EE]">
            Nenhuma reunião encontrada para este filtro.
          </p>
          <p className="text-xs text-[#A39A94]">
            Ajuste os filtros acima ou agende uma nova reunião.
          </p>
        </div>
      ) : (
        <div className="bg-[#17120F] border border-[#30251F] rounded-2xl divide-y divide-[#30251F]">
          {filteredMeetings.map((m) => {
            const waUrl = m.phone ? formatWhatsAppUrl(m.phone, m.contactName) : null;
            const safeLink = m.meetingLink && isSafeHttpUrl(m.meetingLink) ? m.meetingLink : null;

            return (
              <div
                key={m.id}
                className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#11100F] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectMeeting(m)}
                  className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5 text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div className="w-32 shrink-0">
                    <p className="text-sm font-semibold font-mono tabular-nums text-[#F5F1EE]">
                      {formatDateBR(m.meetingDate)}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-[#FF7B42]">
                      {m.startTime} – {m.endTime}
                    </p>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#F5F1EE] truncate">{m.contactName}</p>
                    <p className="text-xs text-[#A39A94] truncate mt-0.5">
                      {[m.companyName, m.meetingType, m.status].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {safeLink && (
                    <a
                      href={safeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-[#A39A94] hover:text-[#F5F1EE] transition-colors"
                      title="Acessar link da reunião"
                      aria-label="Acessar link da reunião"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-[#A39A94] hover:text-[#FF7B42] transition-colors"
                      title="Abrir WhatsApp"
                      aria-label="Abrir WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onRescheduleMeeting(m)}
                    className="p-2 rounded-lg bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-[#A39A94] hover:text-[#F5F1EE] transition-colors cursor-pointer"
                    title="Reagendar"
                    aria-label="Reagendar"
                  >
                    <CalendarClock className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditMeeting(m)}
                    className="p-2 rounded-lg bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-[#A39A94] hover:text-[#F5F1EE] transition-colors cursor-pointer"
                    title="Editar"
                    aria-label="Editar"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectMeeting(m)}
                    className="px-3 py-1.5 rounded-lg bg-[#241A16] hover:bg-[#30251F] border border-[#30251F] text-xs font-medium text-[#F5F1EE] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Detalhes
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
