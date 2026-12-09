import { useCallback, useEffect, useState } from 'react';
import { isIos, isStandalone } from '../../web/pwa.ts';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'installed' | 'manual';

/** Tracks the browser's install prompt. `install()` falls back to instructions text. */
export function useInstallPrompt(appName: string) {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(isStandalone());

  useEffect(() => {
    const onBefore = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onBefore);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBefore);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const manualInstructions = isIos()
    ? `To install ${appName}: tap Share, then “Add to Home Screen”.`
    : `To install ${appName}: open your browser menu and choose “Install app” or “Add to Home screen”.`;

  const install = useCallback(async (): Promise<{ outcome: InstallOutcome; message: string }> => {
    if (installed) return { outcome: 'installed', message: `${appName} is already installed on this device.` };
    if (!promptEvent) return { outcome: 'manual', message: manualInstructions };
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    setPromptEvent(null);
    return choice.outcome === 'accepted'
      ? { outcome: 'accepted', message: `Installing ${appName}…` }
      : { outcome: 'dismissed', message: 'Install canceled.' };
  }, [appName, installed, manualInstructions, promptEvent]);

  return { canPrompt: promptEvent !== null, installed, install };
}
