/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { Download, FileCode2, FileArchive, X } from 'lucide-react';

export default function App() {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [downloading, setDownloading] = useState<'html' | 'zip' | null>(null);

  useEffect(() => {
    const focusFrame = () => {
      try {
        frameRef.current?.contentWindow?.focus();
      } catch {
        // Ignore cross-origin focus errors if any
      }
    };
    const notifyLifecycle = (active: boolean) => {
      try {
        frameRef.current?.contentWindow?.postMessage(
          { type: 'nave-lifecycle', active },
          window.location.origin,
        );
      } catch {
        // Ignore postMessage errors if iframe is not ready
      }
    };
    const onVisibility = () => notifyLifecycle(!document.hidden);
    const onHide = () => notifyLifecycle(false);
    const onShow = () => notifyLifecycle(!document.hidden);
    const onBlur = () => {
      setTimeout(() => {
        if (document.hidden || (!document.hasFocus() && document.activeElement !== frameRef.current)) {
          notifyLifecycle(false);
        }
      }, 60);
    };

    focusFrame();
    window.addEventListener('pointerdown', focusFrame);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onHide);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onShow);
    window.addEventListener('pageshow', onShow);
    return () => {
      window.removeEventListener('pointerdown', focusFrame);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('beforeunload', onHide);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onShow);
      window.removeEventListener('pageshow', onShow);
    };
  }, []);

  const triggerDownload = async (format: 'html' | 'zip') => {
    if (downloading) return;
    setDownloading(format);
    const url = format === 'zip' ? '/nave-2026.zip' : '/nave-2026.html';
    const filename = format === 'zip' ? 'Nave-2026.zip' : 'Nave-2026.html';
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
    } catch {
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setDownloading(null);
      setMenuOpen(false);
    }
  };

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#040711]">
      <iframe
        ref={frameRef}
        src="/nave-2026.html"
        title="NAVE: 2026"
        className="block h-full w-full border-0"
        allow="microphone *; autoplay *"
      />

      {!hidden && (
        <div className="pointer-events-none fixed bottom-3 left-1/2 z-50 -translate-x-1/2">
          {menuOpen ? (
            <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-sky-400/35 bg-[#060b19]/95 px-3 py-2 text-xs font-semibold text-slate-100 shadow-2xl backdrop-blur-md">
              <button
                type="button"
                onClick={() => triggerDownload('html')}
                disabled={downloading !== null}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/15 px-3 py-1.5 text-sky-300 transition hover:bg-sky-500/25 disabled:opacity-50"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                {downloading === 'html' ? 'Descargando...' : 'Descargar HTML'}
              </button>
              <button
                type="button"
                onClick={() => triggerDownload('zip')}
                disabled={downloading !== null}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-400/30 bg-blue-600/25 px-3 py-1.5 text-blue-200 transition hover:bg-blue-600/35 disabled:opacity-50"
              >
                <FileArchive className="h-3.5 w-3.5" />
                {downloading === 'zip' ? 'Descargando...' : 'Descargar ZIP'}
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Cerrar menú de descarga"
                className="cursor-pointer rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-sky-400/30 bg-[#060b19]/85 p-1 text-xs font-semibold text-sky-300 shadow-lg backdrop-blur-md">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 transition hover:bg-sky-500/15"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Descargar juego</span>
              </button>
              <button
                type="button"
                onClick={() => setHidden(true)}
                aria-label="Ocultar botón de descarga"
                className="cursor-pointer rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

