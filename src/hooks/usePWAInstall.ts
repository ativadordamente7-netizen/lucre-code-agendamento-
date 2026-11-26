import { useEffect, useState } from 'react';
import type { DevicePlatform } from '../types/agenda';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function detectDevicePlatform(): {
  platform: DevicePlatform;
  isIOS: boolean;
  isMac: boolean;
  isAndroid: boolean;
  isSafari: boolean;
  defaultDeviceName: string;
} {
  if (typeof navigator === 'undefined') {
    return {
      platform: 'Desktop',
      isIOS: false,
      isMac: false,
      isAndroid: false,
      isSafari: false,
      defaultDeviceName: 'Navegador Web',
    };
  }

  const ua = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isMac = !isIOS && /Macintosh|Mac OS X/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/Chrome|CriOS|FxiOS|Edg/i.test(ua);

  let platform: DevicePlatform = 'Desktop';
  let defaultDeviceName = 'Navegador Desktop';

  if (isIOS) {
    platform = 'iPhone';
    defaultDeviceName = /iPad/i.test(ua) ? 'iPad (Safari)' : 'iPhone (Safari)';
  } else if (isAndroid) {
    platform = 'Android';
    defaultDeviceName = 'Android (Chrome)';
  } else if (isMac) {
    platform = 'Mac';
    defaultDeviceName = isSafari ? 'Mac (Safari)' : 'Mac (Desktop)';
  }

  return { platform, isIOS, isMac, isAndroid, isSafari, defaultDeviceName };
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isMacSafari, setIsMacSafari] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const device = detectDevicePlatform();
    setIsIOS(device.isIOS);
    setIsMacSafari(device.isMac && device.isSafari);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    isMacSafari,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
