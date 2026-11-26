import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, isMacSafari, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (compact) return null;
    return (
      <div className="inline-flex items-center gap-2 text-xs text-[#A39A94]">
        <CheckCircle2 className="w-4 h-4 text-[#F15A24]" />
        <span>Aplicativo instalado neste dispositivo</span>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact
            ? 'px-3 py-1.5 text-xs bg-[#241A16] hover:bg-[#30251F] border border-[#30251F] text-[#F5F1EE]'
            : 'px-4 py-2.5 text-sm bg-gradient-to-r from-[#F15A24] to-[#FF7B42] hover:brightness-110 text-[#F5F1EE]'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Instalar Aplicativo</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact
            ? 'px-3 py-1.5 text-xs bg-[#241A16] hover:bg-[#30251F] border border-[#30251F] text-[#F5F1EE]'
            : 'px-4 py-2.5 text-sm bg-[#241A16] hover:bg-[#30251F] border border-[#30251F] text-[#F5F1EE]'
        }`}
      >
        <Smartphone className="w-4 h-4 text-[#FF7B42] shrink-0" />
        <span>{isIOS ? 'Instalar no iPhone' : isMacSafari ? 'Instalar no Mac' : 'Como instalar PWA'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Instruções de instalação PWA"
        >
          <div className="w-full max-w-md bg-[#17120F] border border-[#30251F] rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#F5F1EE]">Instalar LUCRE CODE</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-[#A39A94] hover:text-[#F5F1EE] hover:bg-[#241A16] transition-colors cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm text-[#A39A94]">
              <div className="p-3.5 rounded-xl bg-[#11100F] border border-[#30251F] space-y-1.5">
                <p className="font-semibold text-[#F5F1EE] flex items-center gap-2">
                  <Share className="w-4 h-4 text-[#FF7B42]" />
                  iPhone / iPad (iOS Safari)
                </p>
                <p className="text-xs leading-relaxed">
                  1. Abra o sistema no navegador <strong className="text-[#F5F1EE]">Safari</strong>.<br />
                  2. Toque no ícone <strong className="text-[#F5F1EE]">Compartilhar</strong> na barra inferior.<br />
                  3. Selecione <strong className="text-[#F5F1EE]">Adicionar à Tela de Início</strong> e confirme.<br />
                  4. Abra o app pelo ícone instalado para liberar as notificações Push.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#11100F] border border-[#30251F] space-y-1.5">
                <p className="font-semibold text-[#F5F1EE]">Mac (Chrome, Edge ou Safari 17+)</p>
                <p className="text-xs leading-relaxed">
                  No Chrome/Edge, clique no ícone de instalação na barra de endereços. No Safari do macOS Sonoma+,
                  acesse <strong className="text-[#F5F1EE]">Arquivo → Adicionar ao Dock</strong>.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#11100F] border border-[#30251F] space-y-1.5">
                <p className="font-semibold text-[#F5F1EE]">Android (Chrome)</p>
                <p className="text-xs leading-relaxed">
                  Toque no menu <strong className="text-[#F5F1EE]">⋮</strong> do Chrome e selecione{' '}
                  <strong className="text-[#F5F1EE]">Instalar aplicativo</strong> ou{' '}
                  <strong className="text-[#F5F1EE]">Adicionar à tela inicial</strong>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[#F15A24] hover:bg-[#FF7B42] text-sm font-semibold text-[#F5F1EE] transition-colors cursor-pointer"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};
