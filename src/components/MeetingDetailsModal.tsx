import React, { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  CalendarClock,
  Check,
  Clock,
  Edit3,
  ExternalLink,
  Mail,
  MessageCircle,
  Phone,
  Trash2,
  X,
} from 'lucide-react';
import { MEETING_STATUSES, type Meeting, type MeetingStatus } from '../types/agenda';
import {
  formatCountdown,
  formatDateBR,
  formatWhatsAppUrl,
  isSafeHttpUrl,
  saoPauloToUtcDate,
} from '../utils/dateTime';

interface MeetingDetailsModalProps {
  meeting: Meeting | null;
  onClose: () => void;
  onEdit: (meeting: Meeting) => void;
  onReschedule: (meeting: Meeting) => void;
  onStatusChange: (meetingId: string, status: MeetingStatus) => Promise<void>;
  onDelete: (meetingId: string) => Promise<void>;
}

export const MeetingDetailsModal: React.FC<MeetingDetailsModalProps> = ({
  meeting,
  onClose,
  onEdit,
  onReschedule,
  onStatusChange,
  onDelete,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setConfirmDelete(false);
    setBusy(false);
  }, [meeting?.id]);

  useEffect(() => {
    if (!meeting) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [meeting]);

  if (!meeting) return null;

  const startUtc = saoPauloToUtcDate(meeting.meetingDate, meeting.startTime).getTime();
  const endUtc = saoPauloToUtcDate(meeting.meetingDate, meeting.endTime).getTime();
  const whatsappUrl = meeting.phone ? formatWhatsAppUrl(meeting.phone, meeting.contactName) : null;
  const safeLink =
    meeting.meetingLink && isSafeHttpUrl(meeting.meetingLink) ? meeting.meetingLink : null;

  const handleStatusUpdate = async (status: MeetingStatus) => {
    if (status === meeting.status || busy) return;
    setBusy(true);
    try {
      await onStatusChange(meeting.id, status);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onDelete(meeting.id);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes da reunião com ${meeting.contactName}`}
    >
      <div className="w-full max-w-xl bg-[#17120F] border border-[#30251F] rounded-2xl shadow-2xl my-auto">
        <div className="px-6 py-4 border-b border-[#30251F] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-[#A39A94]">
              {meeting.meetingType} · {meeting.status}
            </p>
            <h2 className="text-lg font-semibold text-[#F5F1EE] truncate">{meeting.contactName}</h2>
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

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#11100F] border border-[#30251F] rounded-xl p-4">
            <div className="flex items-center gap-2.5 text-sm">
              <Calendar className="w-4 h-4 text-[#F15A24] shrink-0" />
              <span className="font-mono tabular-nums text-[#F5F1EE]">
                {formatDateBR(meeting.meetingDate)}
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-sm">
              <Clock className="w-4 h-4 text-[#F15A24] shrink-0" />
              <span className="font-mono tabular-nums text-[#F5F1EE]">
                {meeting.startTime} – {meeting.endTime}
              </span>
            </div>
            {meeting.companyName && (
              <div className="flex items-center gap-2.5 text-sm text-[#A39A94]">
                <Building2 className="w-4 h-4 text-[#A39A94] shrink-0" />
                <span className="truncate">{meeting.companyName}</span>
              </div>
            )}
            {(meeting.status === 'Agendada' || meeting.status === 'Reagendada') && (
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#FF9A62]">
                <span>Contagem: {formatCountdown(startUtc, endUtc, nowMs)}</span>
              </div>
            )}
            {meeting.phone && (
              <div className="flex items-center gap-2.5 text-sm text-[#A39A94]">
                <Phone className="w-4 h-4 shrink-0" />
                <span className="font-mono tabular-nums">{meeting.phone}</span>
              </div>
            )}
            {meeting.email && (
              <div className="flex items-center gap-2.5 text-sm text-[#A39A94]">
                <Mail className="w-4 h-4 shrink-0" />
                <span className="truncate">{meeting.email}</span>
              </div>
            )}
          </div>

          {meeting.notes && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#A39A94]">Observações</p>
              <p className="text-sm text-[#F5F1EE] whitespace-pre-wrap leading-relaxed bg-[#11100F] border border-[#30251F] rounded-xl p-4">
                {meeting.notes}
              </p>
            </div>
          )}

          {/* Direct access actions */}
          {(safeLink || whatsappUrl) && (
            <div className="flex flex-wrap gap-3">
              {safeLink && (
                <a
                  href={safeLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F15A24] to-[#FF7B42] hover:brightness-110 text-sm font-semibold text-[#F5F1EE] transition-all"
                >
                  <ExternalLink className="w-4 h-4" />
                  Acessar Reunião
                </a>
              )}
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#241A16] hover:bg-[#30251F] border border-[#30251F] text-sm font-medium text-[#F5F1EE] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#FF7B42]" />
                  Conversar no WhatsApp
                </a>
              )}
            </div>
          )}

          {/* Status selector */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#A39A94]">Atualizar status</p>
            <div className="flex flex-wrap gap-2">
              {MEETING_STATUSES.map((statusOption) => {
                const isCurrent = meeting.status === statusOption;
                return (
                  <button
                    key={statusOption}
                    type="button"
                    disabled={busy}
                    onClick={() => handleStatusUpdate(statusOption)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#241A16] border-[#F15A24] text-[#F5F1EE]'
                        : 'bg-[#11100F] border-[#30251F] text-[#A39A94] hover:text-[#F5F1EE]'
                    }`}
                  >
                    {isCurrent && <Check className="w-3 h-3 text-[#F15A24]" />}
                    <span>{statusOption}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Management Footer */}
          <div className="pt-4 border-t border-[#30251F] flex flex-wrap items-center justify-between gap-3">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#A39A94] hover:text-[#FF7B42] hover:bg-[#241A16] transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Excluir
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDeleteConfirm}
                  className="px-3 py-1.5 rounded-lg bg-[#F15A24] hover:bg-[#FF7B42] text-xs font-semibold text-[#F5F1EE] cursor-pointer"
                >
                  Confirmar exclusão
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 rounded-lg bg-[#11100F] border border-[#30251F] text-xs text-[#A39A94] cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReschedule(meeting);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#241A16] hover:bg-[#30251F] border border-[#30251F] text-xs font-medium text-[#F5F1EE] transition-colors cursor-pointer"
              >
                <CalendarClock className="w-3.5 h-3.5 text-[#FF7B42]" />
                Reagendar
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(meeting);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#241A16] hover:bg-[#30251F] border border-[#30251F] text-xs font-medium text-[#F5F1EE] transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#F15A24]" />
                Editar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
