import { Meeting, SAO_PAULO_TZ } from '../types/agenda';

export interface SaoPauloNow {
  dateStr: string; // YYYY-MM-DD
  timeStr: string; // HH:mm
  utcMs: number;
  formattedDateBR: string; // DD/MM/AAAA
  formattedHeaderDate: string; // quinta-feira, 26/11/2026
}

export function getNowInSaoPaulo(referenceDate: Date = new Date()): SaoPauloNow {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SAO_PAULO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(referenceDate);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const y = get('year');
  const m = get('month');
  const d = get('day');
  const h = get('hour') === '24' ? '00' : get('hour');
  const min = get('minute');

  const weekday = new Intl.DateTimeFormat('pt-BR', {
    timeZone: SAO_PAULO_TZ,
    weekday: 'long',
  }).format(referenceDate);

  const dateStr = `${y}-${m}-${d}`;
  const formattedDateBR = `${d}/${m}/${y}`;

  return {
    dateStr,
    timeStr: `${h}:${min}`,
    utcMs: referenceDate.getTime(),
    formattedDateBR,
    formattedHeaderDate: `${weekday.charAt(0).toUpperCase() + weekday.slice(1)}, ${formattedDateBR}`,
  };
}

export function saoPauloToUtcDate(dateStr: string, timeStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);

  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const spParts = new Intl.DateTimeFormat('en-US', {
    timeZone: SAO_PAULO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(utcGuess);

  const getPart = (type: string) => Number(spParts.find((p) => p.type === type)?.value || 0);
  const spAsUtc = Date.UTC(
    getPart('year'),
    getPart('month') - 1,
    getPart('day'),
    getPart('hour') === 24 ? 0 : getPart('hour'),
    getPart('minute'),
    0
  );

  const offsetMs = spAsUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offsetMs);
}

export function formatDateBR(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function formatDateLongBR(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const utc = saoPauloToUtcDate(dateStr, '12:00');
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: SAO_PAULO_TZ,
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(utc);
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addMinutesToTime(startTime: string, minutes: number): string {
  return minutesToTime(timeToMinutes(startTime) + minutes);
}

export function formatCountdown(startUtcMs: number, endUtcMs: number, nowMs: number): string {
  if (nowMs >= startUtcMs && nowMs <= endUtcMs) {
    return 'Em andamento agora';
  }
  const diffMs = startUtcMs - nowMs;
  if (diffMs < 0) {
    return 'Horário encerrado';
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) {
    return `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
  }
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(
    2,
    '0'
  )}s`;
}

export function getWeekDateRange(anchorDateStr: string): { start: string; end: string; days: string[] } {
  const utc = saoPauloToUtcDate(anchorDateStr, '12:00');
  // 0 = Sunday .. 6 = Saturday; use Monday as first day of business week
  const spDay = new Intl.DateTimeFormat('en-US', {
    timeZone: SAO_PAULO_TZ,
    weekday: 'short',
  }).format(utc);
  const dayMap: Record<string, number> = {
    Mon: 0,
    Tue: 1,
    Wed: 2,
    Thu: 3,
    Fri: 4,
    Sat: 5,
    Sun: 6,
  };
  const offsetFromMonday = dayMap[spDay] ?? 0;
  const monday = addDaysToDateStr(anchorDateStr, -offsetFromMonday);
  const days = Array.from({ length: 7 }, (_, i) => addDaysToDateStr(monday, i));
  return { start: days[0], end: days[6], days };
}

export function getMonthCalendarCells(year: number, monthIndex0: number): Array<{ dateStr: string; inMonth: boolean }> {
  const firstDay = new Date(Date.UTC(year, monthIndex0, 1, 12, 0, 0));
  const lastDay = new Date(Date.UTC(year, monthIndex0 + 1, 0, 12, 0, 0));

  // Monday-based grid (0 = Monday .. 6 = Sunday)
  const firstWeekday = (firstDay.getUTCDay() + 6) % 7;
  const totalDays = lastDay.getUTCDate();

  const cells: Array<{ dateStr: string; inMonth: boolean }> = [];

  for (let i = firstWeekday - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(year, monthIndex0, -i, 12, 0, 0));
    cells.push({
      dateStr: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
        d.getUTCDate()
      ).padStart(2, '0')}`,
      inMonth: false,
    });
  }

  for (let day = 1; day <= totalDays; day++) {
    cells.push({
      dateStr: `${year}-${String(monthIndex0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      inMonth: true,
    });
  }

  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1];
    cells.push({
      dateStr: addDaysToDateStr(last.dateStr, 1),
      inMonth: false,
    });
  }

  return cells;
}

export function detectTimeConflict(
  meetings: Meeting[],
  candidate: { meetingDate: string; startTime: string; endTime: string },
  excludeMeetingId?: string
): Meeting | null {
  const candStart = timeToMinutes(candidate.startTime);
  const candEnd = timeToMinutes(candidate.endTime);

  for (const m of meetings) {
    if (excludeMeetingId && m.id === excludeMeetingId) continue;
    if (m.status === 'Cancelada' || m.status === 'Não compareceu') continue;
    if (m.meetingDate !== candidate.meetingDate) continue;

    const mStart = timeToMinutes(m.startTime);
    const mEnd = timeToMinutes(m.endTime);
    if (candStart < mEnd && candEnd > mStart) {
      return m;
    }
  }
  return null;
}

export function formatWhatsAppUrl(phone: string, contactName?: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 8) return null;
  const normalized = digits.length <= 11 && !digits.startsWith('55') ? `55${digits}` : digits;
  const text = contactName
    ? `?text=${encodeURIComponent(`Olá ${contactName}, tudo bem? Sobre nossa reunião agendada:`)}`
    : '';
  return `https://wa.me/${normalized}${text}`;
}

export function formatTimestampSaoPaulo(timestamp?: { toDate?: () => Date } | null): string {
  if (!timestamp || typeof timestamp.toDate !== 'function') return '—';
  const dt = timestamp.toDate();
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: SAO_PAULO_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(dt);
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
