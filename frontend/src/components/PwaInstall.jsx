import React, { useEffect, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';

const DISMISS_KEY = 'zfa:pwa-install-dismissed-at';
const DISMISS_FOR = 7 * 24 * 60 * 60 * 1000;
const PROMPT_DELAY = 18 * 1000;

export default function PwaInstall() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const ios = /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !standalone;
    setInstalled(standalone);
    setIsIos(ios);
    if (standalone) return undefined;

    let timer;
    const wasDismissedRecently = () => {
      const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
      return dismissedAt > 0 && Date.now() - dismissedAt < DISMISS_FOR;
    };
    const schedulePrompt = () => {
      if (wasDismissedRecently()) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setVisible(true), PROMPT_DELAY);
    };
    const capturePrompt = event => {
      event.preventDefault();
      setInstallPrompt(event);
      schedulePrompt();
    };
    const onInstalled = () => {
      setInstalled(true);
      setVisible(false);
      setInstallPrompt(null);
      setShowIosHelp(false);
      window.localStorage.removeItem(DISMISS_KEY);
    };

    window.addEventListener('beforeinstallprompt', capturePrompt);
    window.addEventListener('appinstalled', onInstalled);
    if (ios && !wasDismissedRecently()) schedulePrompt();

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', capturePrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  function dismiss() {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  }

  async function install() {
    if (!installPrompt) {
      setShowIosHelp(true);
      return;
    }
    const promptEvent = installPrompt;
    setInstallPrompt(null);
    setVisible(false);
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice?.outcome === 'accepted') {
      setInstalled(true);
      window.localStorage.removeItem(DISMISS_KEY);
    } else {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    }
  }

  if (installed || !visible || (!installPrompt && !isIos)) return null;

  return <>
    <aside className="pwa-install-prompt" role="dialog" aria-label="Install ZFA" aria-live="polite">
      <div className="pwa-install-copy">
        <span className="pwa-install-icon"><Download size={18}/></span>
        <div><b>Take ZFA with you.</b><p>Install the app for quicker access from your home screen.</p></div>
        <button className="pwa-install-close" type="button" onClick={dismiss} aria-label="Not now"><X size={17}/></button>
      </div>
      <div className="pwa-install-actions">
        <button type="button" className="pwa-install-later" onClick={dismiss}>Not now</button>
        <button type="button" className="pwa-install-confirm" onClick={install}><Download size={15}/> Install app</button>
      </div>
    </aside>
    {showIosHelp && <div className="pwa-help-backdrop" role="presentation" onClick={() => setShowIosHelp(false)}>
      <section className="pwa-help-panel" role="dialog" aria-modal="true" aria-labelledby="pwa-help-title" onClick={event => event.stopPropagation()}>
        <div className="pwa-help-heading"><h2 id="pwa-help-title">Add ZFA to your Home Screen</h2><button type="button" onClick={() => setShowIosHelp(false)} aria-label="Close instructions"><X size={18}/></button></div>
        <p>Install ZFA from Safari's share menu:</p>
        <ol><li>Tap the <Share2 size={15}/> Share button.</li><li>Choose <b>Add to Home Screen</b>.</li><li>Confirm by tapping <b>Add</b>.</li></ol>
      </section>
    </div>}
  </>;
}
