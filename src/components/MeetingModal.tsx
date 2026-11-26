import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CalendarClock, X } from 'lucide-react';
import {
  DURATION_PRESETS,
  MEETING_STATUSES,
  MEETING_TYPES,
  type Meeting,
  type MeetingFormData,
  type MeetingStatus,
  type MeetingType,
} from '../types/agenda';
import {
  addMinutesToTime,
  detectTimeConflict,
  formatDateBR,
  getNowInSaoPaulo,
  isSafeHttpUrl,
  timeToMinutes,
} from '../utils/dateTime';

interface MeetingModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit' | 'reschedule';
  initialMeeting?: Meeting | null;
  prefillDate?: string;
  prefillStartTime?: string;
  existingMeetings: Meeting[];
  onClose: () => void;
  onSave: (data: MeetingFormData, existing?: Meeting | null) => Promise<void>;
}

export const MeetingModal: React.FC<MeetingModalProps> = ({
  isOpen,
  mode,
  initialMeeting,
  prefillDate,
  prefillStartTime,
  existingMeetings,
  onClose,
  onSave,
}) => {
  const nowSP = getNowInSaoPaulo();

  const [form, setForm] = useState<MeetingFormData>({
    contactName: '',
    companyName: '',
    phone: '',
    email: '',
    meetingDate: nowSP.dateStr,
    startTime: '09:00',
    endTime: '10:00',
    meetingType: 'Comercial',
    meetingLink: '',
    notes: '',
    status: 'Agendada',
  });

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSubmitting(false);

    if (initialMeeting) {
      setForm({
        contactName: initialMeeting.contactName,
        companyName: initialMeeting.companyName,
        phone: initialMeeting.phone,
        email: initialMeeting.email,
        meetingDate: initialMeeting.meetingDate,
        startTime: initialMeeting.startTime,
        endTime: initialMeeting.endTime,
        meetingType: initialMeeting.meetingType,
        meetingLink: initialMeeting.meetingLink,
        notes: initialMeeting.notes,
        status: mode === 'reschedule' ? 'Reagendada' : initialMeeting.status,
      });
    } else {
      const start = prefillStartTime || '09:00';
      setForm({
        contactName: '',
        companyName: '',
        phone: '',
        email: '',
        meetingDate: prefillDate || nowSP.dateStr,
        startTime: start,
        endTime: addMinutesToTime(start, 60),
        meetingType: 'Comercial',
        meetingLink: '',
        notes: '',
        status: 'Agendada',
      });
    }
  }, [isOpen, initialMeeting, mode, prefillDate, prefillStartTime, nowSP.dateStr]);

  const conflict = useMemo(() => {
    if (!form.meetingDate || !form.startTime || !form.endTime) return null;
    if (form.status === 'Cancelada' || form.status === 'Não compareceu') return null;
    if (timeToMinutes(form.endTime) <= timeToMinutes(form.startTime)) return null;
    return detectTimeConflict(
      existingMeetings,
      {
        meetingDate: form.meetingDate,
        startTime: form.startTime,
        endTime: form.endTime,
      },
      initialMeeting?.id
    );
  }, [existingMeetings, form.meetingDate, form.startTime, form.endTime, form.status, initialMeeting?.id]);

  if (!isOpen) return null;

  const handleStartTimeChange = (newStart: string) => {
    const prevDuration = Math.max(
      15,
      timeToMinutes(form.endTime) - timeToMinutes(form.startTime) || 60
    );
    setForm((prev) => ({
      ...prev,
      startTime: newStart,
      endTime: addMinutesToTime(newStart, prevDuration),
    }));
  };

  const applyDurationPreset = (minutes: number) => {
    setForm((prev) => ({
      ...prev,
      endTime: addMinutesToTime(prev.startTime, minutes),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!form.contactName.trim()) {
      setError('Informe o nome do contato.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.meetingDate)) {
      setError('Selecione uma data válida.');
      return;
    }
    if (timeToMinutes(form.endTime) <= timeToMinutes(form.startTime)) {
      setError('O horário de término deve ser posterior ao horário de início.');
      return;
    }
    if (form.meetingLink.trim() && !isSafeHttpUrl(form.meetingLink)) {
      setError('O link da reunião deve começar com http:// ou https://.');
      return;
    }
    if (conflict) {
      setError(
        `Conflito de horário com ${conflict.contactName} (${conflict.startTime} - ${conflict.endTime} em ${formatDateBR(
          conflict.meetingDate
        )}).`
      );
      return;
    }

    // Accidental duplicate prevention on create
    if (mode === 'create') {
      const duplicate = existingMeetings.find(
        (m) =>
          m.status !== 'Cancelada' &&
          m.meetingDate === form.meetingDate &&
          m.startTime === form.startTime &&
          m.contactName.trim().toLowerCase() === form.contactName.trim().toLowerCase()
      );
      if (duplicate) {
        setError('Já existe uma reunião idêntica agendada para este contato e horário.');
        return;
      }
    }

    setSubmitting(true);
    try {
      await onSave(form, initialMeeting);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar reunião.');
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle =
    mode === 'create'
      ? 'Nova Reunião'
      : mode === 'reschedule'
        ? 'Reagendar Reunião'
        : 'Editar Reunião';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={modalTitle}
    >
      <div className="w-full max-w-2xl bg-[#17120F] border border-[#30251F] rounded-2xl shadow-2xl my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#30251F]">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="w-5 h-5 text-[#F15A24]" />
            <h2 className="text-base font-semibold text-[#F5F1EE]">{modalTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#A39A94] hover:text-[#F5F1EE] hover:bg-[#241A16] transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#241A16] border border-[#F15A24]/60 text-xs text-[#FF9A62]">
              <AlertCircle className="w-4 h-4 text-[#F15A24] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!error && conflict && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#241A16] border border-[#F15A24]/50 text-xs text-[#FF9A62]">
              <AlertCircle className="w-4 h-4 text-[#FF7B42] shrink-0 mt-0.5" />
              <span>
                Conflito detectado: você já possui reunião com{' '}
                <strong className="text-[#F5F1EE]">{conflict.contactName}</strong> das{' '}
                <span className="font-mono tabular-nums">
                  {conflict.startTime} às {conflict.endTime}
                </span>
                .
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#A39A94] mb-1.5">
                Nome do contato *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                placeholder="Ex.: Mariana Albuquerque"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE] placeholder:text-[#A39A94]/50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A39A94] mb-1.5">
                Nome da empresa
              </label>
              <input
                type="text"
                maxLength={120}
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="Ex.: Grupo Horizonte"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE] placeholder:text-[#A39A94]/50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A39A94] mb-1.5">
                WhatsApp
              </label>
              <input
                type="tel"
                maxLength={32}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="(11) 99999-9999"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE] placeholder:text-[#A39A94]/50 font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A39A94] mb-1.5">
                E-mail (opcional)
              </label>
              <input
                type="email"
                maxLength={160}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="contato@empresa.com.br"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE] placeholder:text-[#A39A94]/50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#A39A94] mb-1.5">
                Data (São Paulo) *
              </label>
              <input
                type="date"
                required
                value={form.meetingDate}
                onChange={(e) => setForm({ ...form, meetingDate: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE] font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A39A94] mb-1.5">
                Horário de início *
              </label>
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => handleStartTimeChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE] font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A39A94] mb-1.5">
                Horário de término *
              </label>
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE] font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#A39A94] mb-2">
              Duração rápida
            </span>
            <div className="flex flex-wrap gap-2">
              {DURATION_PRESETS.map((preset) => {
                const currentDiff = timeToMinutes(form.endTime) - timeToMinutes(form.startTime);
                const active = currentDiff === preset.minutes;
                return (
                  <button
                    key={preset.minutes}
                    type="button"
                    onClick={() => applyDurationPreset(preset.minutes)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#241A16] border-[#F15A24] text-[#FF9A62]'
                        : 'bg-[#11100F] border-[#30251F] text-[#A39A94] hover:text-[#F5F1EE]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#A39A94] mb-1.5">
                Tipo de reunião *
              </label>
              <select
                value={form.meetingType}
                onChange={(e) => setForm({ ...form, meetingType: e.target.value as MeetingType })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE]"
              >
                {MEETING_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {mode !== 'create' && (
              <div>
                <label className="block text-xs font-medium text-[#A39A94] mb-1.5">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as MeetingStatus })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE]"
                >
                  {MEETING_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={mode === 'create' ? '' : 'sm:col-span-2'}>
              <label className="block text-xs font-medium text-[#A39A94] mb-1.5">
                Link da reunião
              </label>
              <input
                type="url"
                maxLength={500}
                value={form.meetingLink}
                onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                placeholder="https://meet.google.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE] placeholder:text-[#A39A94]/50"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A39A94] mb-1.5">
              Observações
            </label>
            <textarea
              rows={3}
              maxLength={2000}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Pauta, objetivos ou contexto importante para esta reunião..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE] placeholder:text-[#A39A94]/50 resize-none"
            />
          </div>

          <div className="pt-3 border-t border-[#30251F] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-sm font-medium text-[#A39A94] hover:text-[#F5F1EE] transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(conflict)}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F15A24] to-[#FF7B42] hover:brightness-110 disabled:opacity-50 text-sm font-semibold text-[#F5F1EE] transition-all cursor-pointer"
            >
              {submitting
                ? 'Salvando...'
                : mode === 'reschedule'
                  ? 'Confirmar Reagendamento'
                  : 'Salvar Reunião'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
