import React, { useEffect, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { Modal } from './ui.jsx';

export default function PwaInstall() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const ios = /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !standalone;
    setInstalled(standalone);
    setIsIos(ios);

    const capturePrompt = event => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setShowIosHelp(false);
    };

    window.addEventListener('beforeinstallprompt', capturePrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', capturePrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed || (!installPrompt && !isIos)) return null;

  async function install() {
    if (!installPrompt) {
      setShowIosHelp(true);
      return;
    }
    const promptEvent = installPrompt;
    setInstallPrompt(null);
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice?.outcome === 'accepted') setInstalled(true);
  }

  return <>
    <button type="button" className="install-app-link" onClick={install}>
      <Download size={15}/><span>Install ZFA</span>
    </button>
    {showIosHelp && <Modal title="Add ZFA to your Home Screen" onClose={() => setShowIosHelp(false)}>
      <div className="install-help">
        <p>Install ZFA from your browser's share menu:</p>
        <ol>
          <li>Tap the <Share2 size={15}/> Share button.</li>
          <li>Choose <b>Add to Home Screen</b>.</li>
          <li>Confirm by tapping <b>Add</b>.</li>
        </ol>
      </div>
    </Modal>}
  </>;
}
