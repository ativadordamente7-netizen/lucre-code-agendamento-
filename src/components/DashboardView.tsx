import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  MessageCircle,
  Plus,
} from 'lucide-react';
import type { Meeting } from '../types/agenda';
import {
  formatCountdown,
  formatDateBR,
  formatWhatsAppUrl,
  getNowInSaoPaulo,
  getWeekDateRange,
  isSafeHttpUrl,
  saoPauloToUtcDate,
} from '../utils/dateTime';

interface DashboardViewProps {
  meetings: Meeting[];
  loading: boolean;
  onNewMeeting: () => void;
  onSelectMeeting: (meeting: Meeting) => void;
  onOpenCalendar: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  meetings,
  loading,
  onNewMeeting,
  onSelectMeeting,
  onOpenCalendar,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const nowSP = useMemo(() => getNowInSaoPaulo(new Date(nowMs)), [nowMs]);
  const weekRange = useMemo(() => getWeekDateRange(nowSP.dateStr), [nowSP.dateStr]);

  const stats = useMemo(() => {
    const todayMeetings = meetings.filter(
      (m) =>
        m.meetingDate === nowSP.dateStr &&
        m.status !== 'Cancelada' &&
        m.status !== 'Não compareceu'
    );

    const weekMeetings = meetings.filter(
      (m) =>
        m.meetingDate >= weekRange.start &&
        m.meetingDate <= weekRange.end &&
        m.status !== 'Cancelada' &&
        m.status !== 'Não compareceu'
    );

    const completedCount = meetings.filter((m) => m.status === 'Realizada').length;
    const cancelledCount = meetings.filter((m) => m.status === 'Cancelada').length;

    const upcomingActive = meetings
      .filter((m) => m.status === 'Agendada' || m.status === 'Reagendada')
      .map((m) => ({
        meeting: m,
        startUtcMs: saoPauloToUtcDate(m.meetingDate, m.startTime).getTime(),
        endUtcMs: saoPauloToUtcDate(m.meetingDate, m.endTime).getTime(),
      }))
      .filter((item) => item.endUtcMs >= nowMs)
      .sort((a, b) => a.startUtcMs - b.startUtcMs);

    return {
      todayCount: todayMeetings.length,
      weekCount: weekMeetings.length,
      completedCount,
      cancelledCount,
      nextItem: upcomingActive[0] || null,
      upcomingList: upcomingActive.slice(0, 6),
    };
  }, [meetings, nowSP.dateStr, weekRange.start, weekRange.end, nowMs]);

  const nextMeeting = stats.nextItem?.meeting || null;
  const nextWhatsappUrl =
    nextMeeting?.phone ? formatWhatsAppUrl(nextMeeting.phone, nextMeeting.contactName) : null;
  const nextSafeLink =
    nextMeeting?.meetingLink && isSafeHttpUrl(nextMeeting.meetingLink)
      ? nextMeeting.meetingLink
      : null;

  return (
    <div className="space-y-8">
      {/* KPI Strip */}
      <section aria-label="Indicadores principais">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-[#17120F] border border-[#30251F] rounded-xl p-4">
            <p className="text-xs text-[#A39A94]">Hoje</p>
            <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#F5F1EE]">
              {loading ? '—' : stats.todayCount}
            </p>
            <p className="mt-1 text-xs text-[#A39A94]">Reuniões agendadas</p>
          </div>

          <div className="bg-[#17120F] border border-[#30251F] rounded-xl p-4">
            <p className="text-xs text-[#A39A94]">Próxima reunião</p>
            <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#FF7B42]">
              {loading ? '—' : nextMeeting ? nextMeeting.startTime : '—'}
            </p>
            <p className="mt-1 text-xs text-[#A39A94] truncate">
              {nextMeeting ? formatDateBR(nextMeeting.meetingDate) : 'Sem compromisso próximo'}
            </p>
          </div>

          <div className="bg-[#17120F] border border-[#30251F] rounded-xl p-4">
            <p className="text-xs text-[#A39A94]">Semana</p>
            <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#F5F1EE]">
              {loading ? '—' : stats.weekCount}
            </p>
            <p className="mt-1 text-xs text-[#A39A94]">Total na semana</p>
          </div>

          <div className="bg-[#17120F] border border-[#30251F] rounded-xl p-4">
            <p className="text-xs text-[#A39A94]">Realizadas</p>
            <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#F5F1EE]">
              {loading ? '—' : stats.completedCount}
            </p>
            <p className="mt-1 text-xs text-[#A39A94]">Concluídas</p>
          </div>

          <div className="col-span-2 sm:col-span-1 bg-[#17120F] border border-[#30251F] rounded-xl p-4">
            <p className="text-xs text-[#A39A94]">Canceladas</p>
            <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#A39A94]">
              {loading ? '—' : stats.cancelledCount}
            </p>
            <p className="mt-1 text-xs text-[#A39A94]">Desmarcadas</p>
          </div>
        </div>
      </section>

      {/* Featured Spotlight Card: PRÓXIMA REUNIÃO */}
      <section aria-label="Próxima reunião em destaque">
        {loading ? (
          <div className="bg-[#241A16] border border-[#30251F] rounded-2xl p-6 sm:p-8 animate-pulse space-y-4">
            <div className="h-4 w-32 bg-[#30251F] rounded" />
            <div className="h-8 w-64 bg-[#30251F] rounded" />
            <div className="h-4 w-48 bg-[#30251F] rounded" />
          </div>
        ) : nextMeeting && stats.nextItem ? (
          <div className="relative overflow-hidden bg-[#241A16] border border-[#30251F] rounded-2xl p-6 sm:p-8 shadow-[0_0_60px_-24px_rgba(241,90,36,0.22)]">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-4 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#FF9A62] font-medium">
                  <span>Próxima Reunião</span>
                  <span className="text-[#A39A94]" aria-hidden="true">·</span>
                  <span>{nextMeeting.meetingType}</span>
                  <span className="text-[#A39A94]" aria-hidden="true">·</span>
                  <span className="text-[#A39A94]">{nextMeeting.status}</span>
                </div>

                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1EE] tracking-tight break-words">
                    {nextMeeting.contactName}
                  </h2>
                  {nextMeeting.companyName && (
                    <p className="mt-1 flex items-center gap-2 text-sm text-[#A39A94]">
                      <Building2 className="w-4 h-4 text-[#FF7B42] shrink-0" />
                      <span>{nextMeeting.companyName}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#F5F1EE]">
                  <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                    <Calendar className="w-4 h-4 text-[#F15A24]" />
                    {formatDateBR(nextMeeting.meetingDate)}
                  </span>
                  <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                    <Clock className="w-4 h-4 text-[#F15A24]" />
                    {nextMeeting.startTime} – {nextMeeting.endTime}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:items-end gap-4 shrink-0">
                <div className="bg-[#11100F] border border-[#30251F] rounded-xl px-4 py-3 sm:text-right">
                  <p className="text-[11px] text-[#A39A94]">Contagem regressiva</p>
                  <p className="mt-0.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#FF7B42]">
                    {formatCountdown(stats.nextItem.startUtcMs, stats.nextItem.endUtcMs, nowMs)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {nextSafeLink && (
                    <a
                      href={nextSafeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F15A24] to-[#FF7B42] hover:brightness-110 text-sm font-semibold text-[#F5F1EE] transition-all whitespace-nowrap"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Entrar na Reunião
                    </a>
                  )}
                  {nextWhatsappUrl && (
                    <a
                      href={nextWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#17120F] hover:bg-[#30251F] border border-[#30251F] text-sm font-medium text-[#F5F1EE] transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4 text-[#FF7B42]" />
                      WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectMeeting(nextMeeting)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#17120F] hover:bg-[#30251F] border border-[#30251F] text-sm font-medium text-[#F5F1EE] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Ver detalhes</span>
                    <ArrowRight className="w-4 h-4 text-[#A39A94]" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-[#17120F] border border-[#30251F] rounded-2xl p-8 text-center space-y-4">
            <p className="text-base font-medium text-[#F5F1EE]">
              Você não possui reuniões agendadas para este período.
            </p>
            <p className="text-sm text-[#A39A94]">
              Organize seu próximo compromisso profissional em poucos segundos com lembretes automáticos.
            </p>
            <button
              type="button"
              onClick={onNewMeeting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F15A24] to-[#FF7B42] hover:brightness-110 text-sm font-semibold text-[#F5F1EE] transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              AGENDAR REUNIÃO
            </button>
          </div>
        )}
      </section>

      {/* Upcoming Appointments List */}
      <section className="space-y-4" aria-label="Próximos compromissos">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-[#F5F1EE]">Próximos compromissos</h3>
          <button
            type="button"
            onClick={onOpenCalendar}
            className="text-xs font-medium text-[#FF7B42] hover:text-[#FF9A62] transition-colors cursor-pointer whitespace-nowrap"
          >
            Abrir Minha Agenda
          </button>
        </div>

        {stats.upcomingList.length === 0 ? (
          <div className="bg-[#17120F] border border-[#30251F] rounded-xl p-6 text-sm text-[#A39A94]">
            Nenhum compromisso futuro encontrado. Clique em <strong className="text-[#F5F1EE]">+ Nova Reunião</strong> para agendar.
          </div>
        ) : (
          <div className="bg-[#17120F] border border-[#30251F] rounded-2xl divide-y divide-[#30251F]">
            {stats.upcomingList.map(({ meeting }) => {
              const waUrl = meeting.phone ? formatWhatsAppUrl(meeting.phone, meeting.contactName) : null;
              return (
                <div
                  key={meeting.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#11100F] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectMeeting(meeting)}
                    className="flex items-start sm:items-center gap-4 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <div className="shrink-0 w-24">
                      <p className="text-sm font-semibold font-mono tabular-nums text-[#F5F1EE]">
                        {meeting.startTime}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-[#A39A94]">
                        {formatDateBR(meeting.meetingDate)}
                      </p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#F5F1EE] truncate">
                        {meeting.contactName}
                      </p>
                      <p className="text-xs text-[#A39A94] truncate">
                        {[meeting.companyName, meeting.meetingType, meeting.status]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0 pl-28 sm:pl-0">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-[#A39A94] hover:text-[#FF7B42] transition-colors"
                        title="Abrir WhatsApp"
                        aria-label={`Conversar no WhatsApp com ${meeting.contactName}`}
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectMeeting(meeting)}
                      className="px-3 py-1.5 rounded-lg bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-xs font-medium text-[#F5F1EE] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Detalhes
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
