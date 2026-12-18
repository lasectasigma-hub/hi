import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { playUiClick } from '../utils/audio';

interface IntroScreenProps {
  onComplete: () => void;
}

export function IntroScreen({ onComplete }: IntroScreenProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const completedRef = useRef(false);
  const [muted, setMuted] = useState(false);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    video.muted = false;
    video
      .play()
      .then(() => {
        if (!cancelled) setMuted(false);
      })
      .catch(() => {
        if (cancelled) return;
        // Browser blocked unmuted autoplay; start muted cleanly
        video.muted = true;
        setMuted(true);
        video.play().catch(() => {
          finishIntro();
        });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleAudio = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
    if (video.paused) {
      video.play().catch(() => {});
    }
  };

  return (
    <div
      onClick={() => {
        const video = videoRef.current;
        if (video && video.muted) {
          video.muted = false;
          setMuted(false);
        }
      }}
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black select-none"
    >
      <video
        ref={videoRef}
        src="/assets/aistudio/lv_0_20261204154818_526bd244.mp4"
        playsInline
        preload="auto"
        onEnded={finishIntro}
        onError={finishIntro}
        className="h-full w-full object-contain"
      />

      <div className="absolute right-4 bottom-4 z-20 flex items-center gap-2 sm:right-6 sm:bottom-6">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleAudio();
          }}
          aria-label={muted ? 'Activar sonido' : 'Silenciar intro'}
          className="flex h-9 w-9 items-center justify-center border border-slate-700/70 bg-black/70 text-slate-300 transition hover:border-slate-500 hover:text-white"
        >
          {muted ? (
            <VolumeX strokeWidth={1.4} className="h-4 w-4" />
          ) : (
            <Volume2 strokeWidth={1.4} className="h-4 w-4 text-orange-400" />
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            playUiClick();
            finishIntro();
          }}
          className="font-mono-tech h-9 border border-slate-700/70 bg-black/70 px-3.5 text-[10px] uppercase tracking-[0.18em] text-slate-300 transition hover:border-orange-500/70 hover:text-white"
        >
          Saltar
        </button>
      </div>
    </div>
  );
}
