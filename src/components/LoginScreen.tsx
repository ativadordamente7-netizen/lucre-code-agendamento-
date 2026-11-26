import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, LogOut, Mail, RefreshCw, ShieldAlert, Lock } from 'lucide-react';
import { OWNER_EMAIL } from '../types/agenda';

interface LoginScreenProps {
  onSendEmailLink: (email: string) => Promise<void>;
  unauthorizedEmail?: string | null;
  unverifiedOwnerEmail?: string | null;
  onResendVerification?: () => Promise<void>;
  onReloadVerification?: () => Promise<void>;
  onLogout?: () => Promise<void>;
  authError?: string | null;
  authSuccess?: string | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onSendEmailLink,
  unauthorizedEmail,
  unverifiedOwnerEmail,
  onResendVerification,
  onReloadVerification,
  onLogout,
  authError,
  authSuccess,
}) => {
  const [email, setEmail] = useState(OWNER_EMAIL);
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      setLocalError('Informe seu e-mail administrativo.');
      return;
    }
    setLoading(true);
    try {
      await onSendEmailLink(normalized);
    } finally {
      setLoading(false);
    }
  };

  const displayError = localError || authError;

  const Alert = ({ children }: { children: React.ReactNode }) => (
    <div className="flex items-start gap-2 bg-[#241A16] border border-[#F15A24]/50 rounded-xl p-3.5 text-xs text-[#FF9A62]">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{children}</span>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-[#F5F1EE] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-[#17120F] border border-[#30251F] rounded-2xl p-8 shadow-2xl">
        <div className="flex items-center gap-3.5 mb-8">
          <div className="w-11 h-11 rounded-xl bg-[#0B0B0B] border border-[#30251F] flex items-center justify-center shrink-0">
            <svg viewBox="0 0 64 64" className="w-7 h-7" fill="none" aria-hidden="true">
              <circle cx="32" cy="32" r="21" stroke="#30251F" strokeWidth="3" />
              <path d="M32 11 A21 21 0 0 1 53 32" stroke="#F15A24" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M25 20 V41 H41" stroke="#F5F1EE" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="45" cy="19" r="3" fill="#FF7B42" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#F5F1EE]">LUCRE CODE</h1>
            <p className="text-xs text-[#A39A94]">Agenda Inteligente</p>
          </div>
        </div>

        {unauthorizedEmail ? (
          <div className="space-y-5">
            <div className="bg-[#241A16] border border-[#F15A24]/40 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-[#FF7B42] text-sm font-semibold">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Acesso Restrito ao Proprietário</span>
              </div>
              <p className="text-sm text-[#A39A94] leading-relaxed">
                A conta <span className="text-[#F5F1EE] font-medium">{unauthorizedEmail}</span> não possui
                permissão para acessar este ambiente privado. Entre com a conta administrativa ({OWNER_EMAIL}).
              </p>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#241A16] hover:bg-[#30251F] border border-[#30251F] text-sm font-semibold text-[#F5F1EE] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sair e trocar de conta
              </button>
            )}
          </div>
        ) : unverifiedOwnerEmail ? (
          <div className="space-y-5">
            <div className="bg-[#241A16] border border-[#F15A24]/40 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-[#FF7B42] text-sm font-semibold">
                <Mail className="w-4 h-4 shrink-0" />
                <span>Confirme seu e-mail para liberar o banco</span>
              </div>
              <p className="text-sm text-[#A39A94] leading-relaxed">
                Você entrou com <span className="text-[#F5F1EE] font-medium">{unverifiedOwnerEmail}</span>, mas o e-mail ainda não foi verificado. Abra o link de acesso enviado para ele.
              </p>
            </div>
            {displayError && <Alert>{displayError}</Alert>}
            {authSuccess && (
              <div className="flex items-start gap-2 bg-[#11100F] border border-[#30251F] rounded-xl p-3.5 text-xs text-[#F5F1EE]">
                <CheckCircle2 className="w-4 h-4 text-[#F15A24] shrink-0 mt-0.5" />
                <span>{authSuccess}</span>
              </div>
            )}
            <div className="space-y-2.5">
              {onReloadVerification && (
                <button
                  type="button"
                  onClick={onReloadVerification}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-[#F15A24] to-[#FF7B42] hover:brightness-110 text-sm font-semibold text-[#F5F1EE] transition-all cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Já verifiquei meu e-mail (Continuar)
                </button>
              )}
              {onResendVerification && (
                <button
                  type="button"
                  onClick={onResendVerification}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#241A16] hover:bg-[#30251F] border border-[#30251F] text-xs font-semibold text-[#F5F1EE] transition-colors cursor-pointer"
                >
                  <Mail className="w-4 h-4 text-[#FF7B42]" />
                  Enviar link de verificação por e-mail
                </button>
              )}
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#11100F] hover:bg-[#241A16] border border-[#30251F] text-xs font-medium text-[#A39A94] hover:text-[#F5F1EE] transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Voltar ao login
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold text-[#F5F1EE]">Acesso administrativo</h2>
              <p className="text-xs text-[#A39A94] leading-relaxed">
                Digite seu e-mail. Enviaremos um link de acesso. Não existe senha: basta clicar no link que chegar na sua caixa de entrada.
              </p>
            </div>

            {displayError && <Alert>{displayError}</Alert>}

            {authSuccess && (
              <div className="flex items-start gap-2 bg-[#11100F] border border-[#30251F] rounded-xl p-3.5 text-xs text-[#F5F1EE]">
                <CheckCircle2 className="w-4 h-4 text-[#F15A24] shrink-0 mt-0.5" />
                <span>{authSuccess}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#A39A94] mb-1.5">E-mail administrativo</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#A39A94] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={OWNER_EMAIL}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#11100F] border border-[#30251F] focus:border-[#F15A24] focus:outline-none text-sm text-[#F5F1EE]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-r from-[#F15A24] to-[#FF7B42] hover:brightness-110 disabled:opacity-60 text-[#F5F1EE] text-sm font-semibold transition-all cursor-pointer shadow-lg shadow-[#F15A24]/15"
              >
                {loading ? 'Enviando...' : 'Enviar link de acesso'}
              </button>
            </form>

            <div className="pt-3 border-t border-[#30251F] flex items-center gap-2 text-xs text-[#A39A94]">
              <Lock className="w-3.5 h-3.5 text-[#F15A24] shrink-0" />
              <span>Ambiente protegido · Fuso America/Sao_Paulo</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
