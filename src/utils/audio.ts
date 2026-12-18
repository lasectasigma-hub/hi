let audioCtx: AudioContext | null = null;

function ensureAudioCtx(): AudioContext | null {
  try {
    if (!audioCtx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(
  freq: number,
  endFreq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
): void {
  const ctx = ensureAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Ignore Web Audio scheduling errors
  }
}

export function playUiClick(): void {
  playTone(540, 380, 0.06, 'triangle', 0.05);
}

export function playLabInteract(): void {
  playTone(440, 680, 0.11, 'sine', 0.06);
}

export function playLabSuccess(): void {
  playTone(523.25, 659.25, 0.16, 'sine', 0.08);
  setTimeout(() => playTone(783.99, 1046.5, 0.22, 'triangle', 0.07), 110);
}

export function playLabError(): void {
  playTone(210, 110, 0.22, 'sawtooth', 0.06);
}

const FAIL_DEATH_SRC = '/assets/aistudio/FAIL_77a2fbcf.mp3';
let failDeathAudio: HTMLAudioElement | null = null;

export function preloadFailAudio(): void {
  failDeathAudio = getOrCreateAudio(failDeathAudio, FAIL_DEATH_SRC, false);
}

export function stopFailAudio(): void {
  if (!failDeathAudio) return;
  try {
    failDeathAudio.pause();
    failDeathAudio.currentTime = 0;
  } catch {
    // Ignore audio errors
  }
}

export function playDeleterHit(): void {
  failDeathAudio = getOrCreateAudio(failDeathAudio, FAIL_DEATH_SRC, false);
  if (!failDeathAudio) return;
  try {
    failDeathAudio.pause();
    failDeathAudio.currentTime = 0;
    failDeathAudio.volume = 0.85;
    void failDeathAudio.play().catch(() => {
      playTone(170, 58, 0.26, 'sawtooth', 0.09);
    });
  } catch {
    playTone(170, 58, 0.26, 'sawtooth', 0.09);
  }
}

export function playWinChime(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    setTimeout(() => playTone(n, n * 1.01, 0.2, 'triangle', 0.07), idx * 90);
  });
}

const CRONOS_STOP_SRC = '/assets/aistudio/STOPTIME_70941eac.mp3';
const CRONOS_DURING_SRC = '/assets/aistudio/DURING_3ed0c570.mp3';

let cronosStopAudio: HTMLAudioElement | null = null;
let cronosDuringAudio: HTMLAudioElement | null = null;
let cronosStopFadeTimer: number | null = null;
let cronosStopFadeInterval: number | null = null;
let cronosStopEndTimer: number | null = null;

function clearCronosStopTimers(): void {
  if (cronosStopFadeTimer !== null) {
    window.clearTimeout(cronosStopFadeTimer);
    cronosStopFadeTimer = null;
  }
  if (cronosStopFadeInterval !== null) {
    window.clearInterval(cronosStopFadeInterval);
    cronosStopFadeInterval = null;
  }
  if (cronosStopEndTimer !== null) {
    window.clearTimeout(cronosStopEndTimer);
    cronosStopEndTimer = null;
  }
}

function getOrCreateAudio(
  current: HTMLAudioElement | null,
  src: string,
  loop = false
): HTMLAudioElement | null {
  try {
    if (current) return current;
    const audio = new Audio(src);
    audio.preload = 'auto';
    audio.loop = loop;
    return audio;
  } catch {
    return null;
  }
}

export function preloadCronosAudio(): void {
  cronosStopAudio = getOrCreateAudio(cronosStopAudio, CRONOS_STOP_SRC, false);
  cronosDuringAudio = getOrCreateAudio(cronosDuringAudio, CRONOS_DURING_SRC, true);
}

export function playCronosStopAudio(): void {
  clearCronosStopTimers();
  cronosStopAudio = getOrCreateAudio(cronosStopAudio, CRONOS_STOP_SRC, false);
  if (!cronosStopAudio) return;

  try {
    cronosStopAudio.pause();
    cronosStopAudio.currentTime = 0;
    cronosStopAudio.volume = 0.85;
    void cronosStopAudio.play().catch(() => {});

    // Trimmed strictly to 6.0 seconds with a smooth fade-out in the last 350ms
    cronosStopFadeTimer = window.setTimeout(() => {
      if (!cronosStopAudio) return;
      const startVol = cronosStopAudio.volume;
      let step = 0;
      const totalSteps = 10;
      cronosStopFadeInterval = window.setInterval(() => {
        step += 1;
        if (cronosStopAudio) {
          cronosStopAudio.volume = Math.max(0, startVol * (1 - step / totalSteps));
        }
        if (step >= totalSteps && cronosStopFadeInterval !== null) {
          window.clearInterval(cronosStopFadeInterval);
          cronosStopFadeInterval = null;
        }
      }, 35);
    }, 5650);

    cronosStopEndTimer = window.setTimeout(() => {
      clearCronosStopTimers();
      if (cronosStopAudio) {
        cronosStopAudio.pause();
        cronosStopAudio.currentTime = 0;
      }
    }, 6000);
  } catch {
    // Ignore audio playback errors
  }
}

export function playCronosDuringAudio(): void {
  cronosDuringAudio = getOrCreateAudio(cronosDuringAudio, CRONOS_DURING_SRC, true);
  if (!cronosDuringAudio) return;
  try {
    cronosDuringAudio.pause();
    cronosDuringAudio.currentTime = 0;
    cronosDuringAudio.volume = 0.65;
    cronosDuringAudio.loop = true;
    void cronosDuringAudio.play().catch(() => {});
  } catch {
    // Ignore audio playback errors
  }
}

export function stopCronosDuringAudio(): void {
  if (!cronosDuringAudio) return;
  try {
    cronosDuringAudio.pause();
    cronosDuringAudio.currentTime = 0;
  } catch {
    // Ignore
  }
}

export function stopAllCronosAudio(): void {
  clearCronosStopTimers();
  [cronosStopAudio, cronosDuringAudio].forEach((a) => {
    if (!a) return;
    try {
      a.pause();
      a.currentTime = 0;
    } catch {
      // Ignore
    }
  });
}

export function playBiometricSync(): void {
  playTone(220, 440, 0.45, 'sine', 0.06);
  setTimeout(() => playTone(440, 880, 0.45, 'triangle', 0.05), 260);
}

export function playKnifeImpact(): void {
  playTone(960, 180, 0.14, 'triangle', 0.09);
  setTimeout(() => playTone(420, 95, 0.24, 'sawtooth', 0.06), 30);
}

export function playMonitorSwallow(): void {
  playTone(180, 720, 0.38, 'sine', 0.07);
  setTimeout(() => playTone(720, 260, 0.42, 'triangle', 0.06), 240);
  setTimeout(() => playTone(520, 1040, 0.32, 'sine', 0.06), 540);
}

let spaceDroneNodes: { osc1: OscillatorNode; osc2: OscillatorNode; gain: GainNode } | null = null;

export function startSpaceAmbience(): void {
  const ctx = ensureAudioCtx();
  if (!ctx || spaceDroneNodes) return;
  try {
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(55, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(82.4, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 2.8);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    spaceDroneNodes = { osc1, osc2, gain };
  } catch {
    // Ignore Web Audio errors
  }
}

export function stopSpaceAmbience(): void {
  if (!spaceDroneNodes) return;
  const ctx = ensureAudioCtx();
  const nodes = spaceDroneNodes;
  spaceDroneNodes = null;
  try {
    if (ctx) {
      const now = ctx.currentTime;
      nodes.gain.gain.cancelScheduledValues(now);
      nodes.gain.gain.setValueAtTime(Math.max(0.0001, nodes.gain.gain.value), now);
      nodes.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      setTimeout(() => {
        try {
          nodes.osc1.stop();
          nodes.osc2.stop();
        } catch {
          // Ignore
        }
      }, 380);
    } else {
      nodes.osc1.stop();
      nodes.osc2.stop();
    }
  } catch {
    // Ignore
  }
}

export type TutorialVoiceKey =
  | 'saludo'
  | 'primera'
  | 'preparado'
  | 'segunda'
  | 'auch'
  | 'ultima';

const TUTORIAL_VOICE_SOURCES: Record<TutorialVoiceKey, string> = {
  saludo: '/assets/aistudio/Saludo.Inicial_da956a95.mp3',
  primera: '/assets/aistudio/PrimeraLecci_n_fc7ae567.mp3',
  preparado: '/assets/aistudio/EstarPreparado_6e7a3bd6.mp3',
  segunda: '/assets/aistudio/SegundaLecci_n_50609c57.mp3',
  auch: '/assets/aistudio/Auch_da2511a9.mp3',
  ultima: '/assets/aistudio/UltimaFrase_4c74eccc.mp3',
};

const tutorialVoiceCache: Partial<Record<TutorialVoiceKey, HTMLAudioElement>> = {};
const tutorialBufferCache: Partial<Record<TutorialVoiceKey, AudioBuffer>> = {};
const tutorialBufferPromises: Partial<Record<TutorialVoiceKey, Promise<AudioBuffer | null>>> = {};
let activeTutorialAudio: HTMLAudioElement | null = null;
let activeTutorialEndHandler: (() => void) | null = null;
let activeTutorialSource: AudioBufferSourceNode | null = null;
let activeTutorialPlayToken = 0;

function loadTutorialBuffer(key: TutorialVoiceKey): Promise<AudioBuffer | null> {
  if (tutorialBufferCache[key]) return Promise.resolve(tutorialBufferCache[key]!);
  if (tutorialBufferPromises[key]) return tutorialBufferPromises[key]!;

  const promise = (async () => {
    try {
      const ctx = ensureAudioCtx();
      if (!ctx) return null;
      const resp = await fetch(TUTORIAL_VOICE_SOURCES[key]);
      if (!resp.ok) return null;
      const arr = await resp.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      tutorialBufferCache[key] = decoded;
      return decoded;
    } catch {
      return null;
    }
  })();

  tutorialBufferPromises[key] = promise;
  return promise;
}

export function preloadTutorialVoices(): void {
  (Object.keys(TUTORIAL_VOICE_SOURCES) as TutorialVoiceKey[]).forEach((key) => {
    const existing = tutorialVoiceCache[key] ?? null;
    const created = getOrCreateAudio(existing, TUTORIAL_VOICE_SOURCES[key], false);
    if (created) {
      tutorialVoiceCache[key] = created;
      try {
        created.load();
      } catch {
        // Ignore load errors
      }
    }
    void loadTutorialBuffer(key);
  });
}

export function stopTutorialVoice(): void {
  activeTutorialPlayToken += 1;
  if (activeTutorialSource) {
    try {
      activeTutorialSource.onended = null;
      activeTutorialSource.stop();
      activeTutorialSource.disconnect();
    } catch {
      // Ignore already stopped source
    }
    activeTutorialSource = null;
  }
  if (activeTutorialAudio) {
    try {
      if (activeTutorialEndHandler) {
        activeTutorialAudio.removeEventListener('ended', activeTutorialEndHandler);
      }
      activeTutorialAudio.pause();
      activeTutorialAudio.currentTime = 0;
    } catch {
      // Ignore
    }
  }
  activeTutorialAudio = null;
  activeTutorialEndHandler = null;
}

export function playTutorialVoice(
  key: TutorialVoiceKey,
  onEnded?: () => void,
  onBlocked?: () => void,
  onStarted?: () => void,
): void {
  stopTutorialVoice();
  const token = activeTutorialPlayToken;
  const src = TUTORIAL_VOICE_SOURCES[key];

  const playViaHtmlAudio = () => {
    if (token !== activeTutorialPlayToken) return;
    const audio = getOrCreateAudio(tutorialVoiceCache[key] ?? null, src, false);
    if (audio) tutorialVoiceCache[key] = audio;

    if (!audio) {
      onStarted?.();
      onEnded?.();
      return;
    }

    activeTutorialAudio = audio;
    const finish = () => {
      if (activeTutorialAudio === audio) {
        activeTutorialAudio = null;
        activeTutorialEndHandler = null;
      }
      if (token === activeTutorialPlayToken) {
        onEnded?.();
      }
    };
    activeTutorialEndHandler = finish;
    audio.addEventListener('ended', finish, { once: true });

    try {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = 0.95;
      const p = audio.play();
      if (p) {
        p.then(() => {
          if (token === activeTutorialPlayToken) {
            onStarted?.();
          }
        }).catch(() => {
          if (token !== activeTutorialPlayToken) return;
          if (onBlocked) {
            onBlocked();
          } else {
            onStarted?.();
            window.setTimeout(finish, 3200);
          }
        });
      } else {
        onStarted?.();
      }
    } catch {
      if (onBlocked) {
        onBlocked();
      } else {
        onStarted?.();
        window.setTimeout(finish, 3200);
      }
    }
  };

  const ctx = ensureAudioCtx();
  const cachedBuf = tutorialBufferCache[key];

  // Fast path: decoded AudioBuffer plays on the exact next audio frame (0ms delay!)
  if (ctx && cachedBuf) {
    const startBuffer = () => {
      if (token !== activeTutorialPlayToken) return;
      try {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = cachedBuf;
        gain.gain.value = 0.96;
        source.connect(gain);
        gain.connect(ctx.destination);
        activeTutorialSource = source;
        source.onended = () => {
          if (activeTutorialSource === source) {
            activeTutorialSource = null;
          }
          if (token === activeTutorialPlayToken) {
            onEnded?.();
          }
        };
        onStarted?.();
        source.start(0);
      } catch {
        playViaHtmlAudio();
      }
    };

    if (ctx.state === 'running') {
      startBuffer();
    } else {
      ctx
        .resume()
        .then(() => {
          if (ctx.state === 'running') startBuffer();
          else playViaHtmlAudio();
        })
        .catch(() => playViaHtmlAudio());
    }
    return;
  }

  // Fallback while buffer decodes or if Web Audio is unavailable
  void loadTutorialBuffer(key).then((buf) => {
    if (token !== activeTutorialPlayToken) return;
    if (buf && ctx && ctx.state === 'running' && !activeTutorialAudio && !activeTutorialSource) {
      playTutorialVoice(key, onEnded, onBlocked, onStarted);
    }
  });
  playViaHtmlAudio();
}

export function stopTransmissionVoice(): void {
  stopTutorialVoice();
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore SpeechSynthesis unavailability
  }
}

export function speakTransmission(englishText: string): void {
  playTone(720, 960, 0.07, 'sine', 0.035);
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(englishText);
    utter.lang = 'en-US';
    utter.rate = 0.94;
    utter.pitch = 0.88;
    utter.volume = 0.72;
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find(
        (v) =>
          /en[-_](us|gb)/i.test(v.lang) && /male|david|daniel|alex|google/i.test(v.name),
      ) || voices.find((v) => /en/i.test(v.lang));
    if (preferred) utter.voice = preferred;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore SpeechSynthesis failures gracefully
  }
}
