import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  SAO_PAULO_TZ,
  type CalendarViewMode,
  type Meeting,
} from '../types/agenda';
import {
  addDaysToDateStr,
  formatDateBR,
  formatDateLongBR,
  getMonthCalendarCells,
  getNowInSaoPaulo,
  getWeekDateRange,
  saoPauloToUtcDate,
} from '../utils/dateTime';

interface CalendarViewProps {
  meetings: Meeting[];
  onSelectMeeting: (meeting: Meeting) => void;
  onQuickSchedule: (dateStr: string, startTime: string) => void;
}

const HOURS = Array.from({ length: 15 }, (_, i) => i + 7); // 07:00 to 21:00
const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function getStatusStyles(status: Meeting['status']): string {
  switch (status) {
    case 'Realizada':
      return 'bg-[#11100F] border-[#30251F] text-[#A39A94]';
    case 'Cancelada':
    case 'Não compareceu':
      return 'bg-[#0B0B0B] border-[#30251F]/60 text-[#A39A94]/60 line-through';
    case 'Reagendada':
      return 'bg-[#241A16] border-[#FF7B42]/60 text-[#F5F1EE]';
    case 'Agendada':
    default:
      return 'bg-[#241A16] border-[#F15A24]/50 text-[#F5F1EE]';
  }
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  meetings,
  onSelectMeeting,
  onQuickSchedule,
}) => {
  const nowSP = getNowInSaoPaulo();
  const [viewMode, setViewMode] = useState<CalendarViewMode>('week');
  const [anchorDate, setAnchorDate] = useState<string>(nowSP.dateStr);

  const meetingsByDate = useMemo(() => {
    const map = new Map<string, Meeting[]>();
    for (const m of meetings) {
      const list = map.get(m.meetingDate) || [];
      list.push(m);
      map.set(m.meetingDate, list);
    }
    return map;
  }, [meetings]);

  const weekRange = useMemo(() => getWeekDateRange(anchorDate), [anchorDate]);

  const [anchorYear, anchorMonth] = anchorDate.split('-').map(Number);
  const monthCells = useMemo(
    () => getMonthCalendarCells(anchorYear, anchorMonth - 1),
    [anchorYear, anchorMonth]
  );

  const monthTitle = useMemo(() => {
    const dt = saoPauloToUtcDate(anchorDate, '12:00');
    const formatted = new Intl.DateTimeFormat('pt-BR', {
      timeZone: SAO_PAULO_TZ,
      month: 'long',
      year: 'numeric',
    }).format(dt);
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }, [anchorDate]);

  const navigatePrev = () => {
    if (viewMode === 'day') setAnchorDate((d) => addDaysToDateStr(d, -1));
    else if (viewMode === 'week') setAnchorDate((d) => addDaysToDateStr(d, -7));
    else {
      const prevMonth = new Date(Date.UTC(anchorYear, anchorMonth - 2, 1, 12, 0, 0));
      setAnchorDate(
        `${prevMonth.getUTCFullYear()}-${String(prevMonth.getUTCMonth() + 1).padStart(2, '0')}-01`
      );
    }
  };

  const navigateNext = () => {
    if (viewMode === 'day') setAnchorDate((d) => addDaysToDateStr(d, 1));
    else if (viewMode === 'week') setAnchorDate((d) => addDaysToDateStr(d, 7));
    else {
      const nextMonth = new Date(Date.UTC(anchorYear, anchorMonth, 1, 12, 0, 0));
      setAnchorDate(
        `${nextMonth.getUTCFullYear()}-${String(nextMonth.getUTCMonth() + 1).padStart(2, '0')}-01`
      );
    }
  };

  const headerLabel =
    viewMode === 'day'
      ? formatDateLongBR(anchorDate)
      : viewMode === 'week'
        ? `${formatDateBR(weekRange.start)} – ${formatDateBR(weekRange.end)}`
        : monthTitle;

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#17120F] border border-[#30251F] rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={navigatePrev}
              className="p-2 rounded-lg bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-[#A39A94] hover:text-[#F5F1EE] transition-colors cursor-pointer"
              aria-label="Período anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(nowSP.dateStr)}
              className="px-3 py-1.5 rounded-lg bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-xs font-medium text-[#F5F1EE] transition-colors cursor-pointer whitespace-nowrap"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={navigateNext}
              className="p-2 rounded-lg bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-[#A39A94] hover:text-[#F5F1EE] transition-colors cursor-pointer"
              aria-label="Próximo período"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <h2 className="text-sm sm:text-base font-semibold text-[#F5F1EE] tabular-nums">
            {headerLabel}
          </h2>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
          {/* Clean Legend */}
          <div className="flex items-center gap-3 text-[11px] text-[#A39A94]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm bg-[#F15A24]" />
              Futura
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm bg-[#30251F]" />
              Realizada
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm border border-[#30251F]" />
              Cancelada
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#11100F] border border-[#30251F] rounded-xl">
            {(
              [
                { id: 'day', label: 'Dia' },
                { id: 'week', label: 'Semana' },
                { id: 'month', label: 'Mês' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === tab.id
                    ? 'bg-[#241A16] text-[#FF7B42]'
                    : 'text-[#A39A94] hover:text-[#F5F1EE]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* DAY VIEW */}
      {viewMode === 'day' && (
        <div className="bg-[#17120F] border border-[#30251F] rounded-2xl divide-y divide-[#30251F]">
          {HOURS.map((hour) => {
            const hourPrefix = String(hour).padStart(2, '0');
            const slotStart = `${hourPrefix}:00`;
            const dayMeetings = (meetingsByDate.get(anchorDate) || []).filter((m) =>
              m.startTime.startsWith(`${hourPrefix}:`)
            );

            return (
              <div key={hour} className="flex items-stretch min-h-[64px]">
                <div className="w-20 shrink-0 px-4 py-3 border-r border-[#30251F] text-xs font-mono tabular-nums text-[#A39A94]">
                  {slotStart}
                </div>
                <div className="flex-1 p-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
                  {dayMeetings.length > 0 ? (
                    dayMeetings.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMeeting(m)}
                        className={`flex-1 text-left px-3.5 py-2.5 rounded-xl border transition-colors hover:border-[#F15A24] cursor-pointer ${getStatusStyles(
                          m.status
                        )}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold truncate">{m.contactName}</span>
                          <span className="text-xs font-mono tabular-nums text-[#FF9A62] shrink-0">
                            {m.startTime} – {m.endTime}
                          </span>
                        </div>
                        <p className="text-xs text-[#A39A94] truncate mt-0.5">
                          {[m.companyName, m.meetingType, m.status].filter(Boolean).join(' · ')}
                        </p>
                      </button>
                    ))
                  ) : (
                    <button
                      type="button"
                      onClick={() => onQuickSchedule(anchorDate, slotStart)}
                      className="w-full h-full min-h-[42px] px-3 rounded-xl border border-dashed border-transparent hover:border-[#30251F] hover:bg-[#11100F] text-left text-xs text-[#A39A94]/60 hover:text-[#F5F1EE] flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#F15A24]" />
                      <span>Horário disponível ({slotStart}) — clique para agendar</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekRange.days.map((dayStr, index) => {
            const isToday = dayStr === nowSP.dateStr;
            const dayItems = meetingsByDate.get(dayStr) || [];
            return (
              <div
                key={dayStr}
                className={`bg-[#17120F] border rounded-2xl flex flex-col min-h-[260px] ${
                  isToday ? 'border-[#F15A24]/70' : 'border-[#30251F]'
                }`}
              >
                <div className="px-3.5 py-3 border-b border-[#30251F] flex items-center justify-between">
                  <div>
                    <p className={`text-xs font-semibold ${isToday ? 'text-[#FF7B42]' : 'text-[#A39A94]'}`}>
                      {WEEKDAY_LABELS[index]}
                    </p>
                    <p className="text-sm font-bold font-mono tabular-nums text-[#F5F1EE]">
                      {formatDateBR(dayStr).slice(0, 5)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickSchedule(dayStr, '09:00')}
                    className="p-1.5 rounded-lg bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-[#A39A94] hover:text-[#FF7B42] transition-colors cursor-pointer"
                    title={`Agendar em ${formatDateBR(dayStr)}`}
                    aria-label={`Agendar em ${formatDateBR(dayStr)}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-2.5 space-y-2 flex-1">
                  {dayItems.length === 0 ? (
                    <p className="text-xs text-[#A39A94]/60 p-2">Sem reuniões</p>
                  ) : (
                    dayItems.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMeeting(m)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-colors hover:border-[#F15A24] cursor-pointer ${getStatusStyles(
                          m.status
                        )}`}
                      >
                        <p className="text-[11px] font-mono tabular-nums text-[#FF9A62]">
                          {m.startTime} – {m.endTime}
                        </p>
                        <p className="text-xs font-semibold truncate mt-0.5">{m.contactName}</p>
                        <p className="text-[11px] text-[#A39A94] truncate">{m.meetingType}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="bg-[#17120F] border border-[#30251F] rounded-2xl overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[#30251F] bg-[#11100F]">
            {WEEKDAY_LABELS.map((label) => (
              <div
                key={label}
                className="py-2.5 px-2 text-center text-xs font-semibold text-[#A39A94]"
              >
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[#30251F]">
            {monthCells.map((cell) => {
              const isToday = cell.dateStr === nowSP.dateStr;
              const dayItems = meetingsByDate.get(cell.dateStr) || [];
              const dayNum = cell.dateStr.split('-')[2];

              return (
                <div
                  key={cell.dateStr}
                  className={`min-h-[104px] sm:min-h-[120px] p-1.5 sm:p-2 flex flex-col gap-1 ${
                    cell.inMonth ? 'bg-[#17120F]' : 'bg-[#0B0B0B]/70 opacity-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setAnchorDate(cell.dateStr);
                        setViewMode('day');
                      }}
                      className={`w-6 h-6 rounded-md text-xs font-mono tabular-nums flex items-center justify-center cursor-pointer transition-colors ${
                        isToday
                          ? 'bg-[#F15A24] text-[#F5F1EE] font-bold'
                          : 'text-[#A39A94] hover:text-[#F5F1EE] hover:bg-[#241A16]'
                      }`}
                    >
                      {Number(dayNum)}
                    </button>
                    {cell.inMonth && (
                      <button
                        type="button"
                        onClick={() => onQuickSchedule(cell.dateStr, '09:00')}
                        className="opacity-0 hover:opacity-100 focus:opacity-100 p-1 rounded text-[#A39A94] hover:text-[#FF7B42] transition-opacity cursor-pointer"
                        aria-label={`Agendar em ${formatDateBR(cell.dateStr)}`}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-1 overflow-hidden">
                    {dayItems.slice(0, 3).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMeeting(m)}
                        className={`w-full text-left px-1.5 py-1 rounded-md border text-[11px] truncate transition-colors hover:border-[#F15A24] cursor-pointer ${getStatusStyles(
                          m.status
                        )}`}
                      >
                        <span className="font-mono tabular-nums text-[#FF9A62] mr-1">
                          {m.startTime}
                        </span>
                        <span>{m.contactName}</span>
                      </button>
                    ))}
                    {dayItems.length > 3 && (
                      <button
                        type="button"
                        onClick={() => {
                          setAnchorDate(cell.dateStr);
                          setViewMode('day');
                        }}
                        className="text-[10px] text-[#FF7B42] px-1 cursor-pointer"
                      >
                        +{dayItems.length - 3} mais
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
