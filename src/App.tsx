import { useCallback, useEffect, useRef, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { CharacterEditorScreen } from './components/CharacterEditorScreen';
import { FlightArena } from './components/FlightArena';
import { FlightHubScreen } from './components/FlightHubScreen';
import { KaelLabScreen } from './components/KaelLabScreen';
import { LevelMenu } from './components/LevelMenu';
import { SettingsModal } from './components/SettingsModal';
import { SkillTreeScreen } from './components/SkillTreeScreen';
import { StartScreen } from './components/StartScreen';
import { StoryIntroScreen } from './components/StoryIntroScreen';
import { TutorialArena } from './components/TutorialArena';
import {
  CRONOS_SKILL_COST,
  DASH_SKILL_COST,
  LEVELS,
  loadSaveState,
  persistSaveState,
} from './data/gameData';
import type { GameSettings, LevelConfig, SaveState, ScreenId } from './types/game';
import { preloadTutorialVoices } from './utils/audio';

export default function App() {
  const [save, setSave] = useState<SaveState>(() => loadSaveState());
  const [screen, setScreen] = useState<ScreenId>(() =>
    loadSaveState().hasCompletedTutorial ? 'home' : 'intro',
  );
  const [skillsReturnScreen, setSkillsReturnScreen] = useState<'home' | 'levels'>('levels');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeLevel, setActiveLevel] = useState<LevelConfig>(LEVELS[0]);
  const [screenCycle, setScreenCycle] = useState(1);

  const [curtainOpacity, setCurtainOpacity] = useState(1);
  const transitionTimersRef = useRef<number[]>([]);
  const [mobileLandscapeBlocked, setMobileLandscapeBlocked] = useState(false);

  useEffect(() => {
    persistSaveState(save);
  }, [save]);

  // Orientation Policy: allow horizontal ONLY in 'lab'; lock/guard portrait elsewhere (including tutorial) on mobile
  useEffect(() => {
    if (screen === 'intro' || screen === 'lab' || screen === 'tutorial') {
      preloadTutorialVoices();
    }

    const checkOrientation = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isCoarseMobile =
        (window.matchMedia?.('(pointer: coarse)').matches ||
          /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) &&
        Math.min(w, h) <= 620;
      const isLandscape = w > h;
      setMobileLandscapeBlocked(screen !== 'lab' && isCoarseMobile && isLandscape);
    };

    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);

    try {
      const scrOri = window.screen?.orientation as
        | (ScreenOrientation & { lock?: (mode: string) => Promise<void>; unlock?: () => void })
        | undefined;
      if (scrOri) {
        if (screen === 'lab') {
          scrOri.lock?.('landscape')?.catch(() => {
            scrOri.unlock?.();
          });
        } else {
          scrOri.lock?.('portrait')?.catch(() => {});
        }
      }
    } catch {
      // Orientation lock API not supported outside fullscreen/PWA
    }

    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, [screen]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setCurtainOpacity(0);
    }, 60);
    return () => {
      window.clearTimeout(t);
      transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const clearTransitionTimers = () => {
    transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
    transitionTimersRef.current = [];
  };

  const navigateWithBlackout = useCallback(
    (nextScreen: ScreenId, afterSwap?: () => void) => {
      clearTransitionTimers();

      if (save.settings.disableTransitions) {
        afterSwap?.();
        setScreen(nextScreen);
        setScreenCycle((c) => c + 1);
        setCurtainOpacity(0);
        return;
      }

      setCurtainOpacity(1);

      const t1 = window.setTimeout(() => {
        afterSwap?.();
        setScreen(nextScreen);
        setScreenCycle((c) => c + 1);

        const t2 = window.setTimeout(() => {
          setCurtainOpacity(0);
        }, 120);
        transitionTimersRef.current.push(t2);
      }, 320);

      transitionTimersRef.current.push(t1);
    },
    [save.settings.disableTransitions],
  );

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSave((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const handleOpenSkills = useCallback(
    (from: 'home' | 'levels') => {
      navigateWithBlackout('skills', () => setSkillsReturnScreen(from));
    },
    [navigateWithBlackout],
  );

  const handleBuyDash = useCallback(() => {
    setSave((prev) => {
      if (prev.skills.includes('dash') || prev.points < DASH_SKILL_COST) return prev;
      return {
        ...prev,
        points: prev.points - DASH_SKILL_COST,
        skills: [...prev.skills, 'dash'],
        equippedSkills: prev.equippedSkills.includes('dash')
          ? prev.equippedSkills
          : [...prev.equippedSkills, 'dash'],
      };
    });
  }, []);

  const handleToggleEquipDash = useCallback(() => {
    setSave((prev) => {
      if (!prev.skills.includes('dash')) return prev;
      const isEq = prev.equippedSkills.includes('dash');
      return {
        ...prev,
        equippedSkills: isEq
          ? prev.equippedSkills.filter((id) => id !== 'dash')
          : [...prev.equippedSkills, 'dash'],
      };
    });
  }, []);

  const handleBuyCronos = useCallback(() => {
    setSave((prev) => {
      if (prev.skills.includes('cronos') || prev.points < CRONOS_SKILL_COST) return prev;
      return {
        ...prev,
        points: prev.points - CRONOS_SKILL_COST,
        skills: [...prev.skills, 'cronos'],
        equippedSkills: prev.equippedSkills.includes('cronos')
          ? prev.equippedSkills
          : [...prev.equippedSkills, 'cronos'],
      };
    });
  }, []);

  const handleToggleEquipCronos = useCallback(() => {
    setSave((prev) => {
      if (!prev.skills.includes('cronos')) return prev;
      const isEq = prev.equippedSkills.includes('cronos');
      return {
        ...prev,
        equippedSkills: isEq
          ? prev.equippedSkills.filter((id) => id !== 'cronos')
          : [...prev.equippedSkills, 'cronos'],
      };
    });
  }, []);

  const handleChangeCharacterColor = useCallback((hex: string) => {
    setSave((prev) => ({
      ...prev,
      characterColor: hex,
    }));
  }, []);

  const handleSelectLevel = useCallback(
    (lvl: LevelConfig) => {
      navigateWithBlackout('playing', () => setActiveLevel(lvl));
    },
    [navigateWithBlackout],
  );

  const handleCompleteTutorial = useCallback(() => {
    setSave((prev) => ({
      ...prev,
      hasCompletedTutorial: true,
    }));
    navigateWithBlackout('home');
  }, [navigateWithBlackout]);

  const handleLevelWin = useCallback((lvl: LevelConfig) => {
    setSave((prev) => {
      const nextUnlocked =
        lvl.unlocks !== null && !prev.unlockedIds.includes(lvl.unlocks)
          ? [...prev.unlockedIds, lvl.unlocks]
          : prev.unlockedIds;

      return {
        ...prev,
        points: prev.points + lvl.pts,
        unlockedIds: nextUnlocked,
        wins: {
          ...prev.wins,
          [lvl.id]: (prev.wins[lvl.id] || 0) + 1,
        },
        bestPct: {
          ...prev.bestPct,
          [lvl.id]: 100,
        },
      };
    });
  }, []);

  const handleProgressPct = useCallback((levelId: number, pct: number) => {
    setSave((prev) => {
      const prevPct = prev.bestPct[levelId] ?? 0;
      if (pct <= prevPct) return prev;
      return {
        ...prev,
        bestPct: {
          ...prev.bestPct,
          [levelId]: pct,
        },
      };
    });
  }, []);

  return (
    <div
      className={`relative h-dvh w-screen overflow-hidden ${
        screen === 'intro'
          ? 'bg-black'
          : save.settings.menuTheme === 'light'
            ? 'bg-[#eef2f6]'
            : 'bg-black'
      } ${save.settings.disableTransitions ? 'nx-no-transitions' : ''}`}
    >
      {screen === 'intro' && (
        <StoryIntroScreen
          key={`intro-${screenCycle}`}
          disableTransitions={save.settings.disableTransitions}
          onComplete={() => navigateWithBlackout('lab')}
        />
      )}

      {screen === 'lab' && (
        <KaelLabScreen
          key={`lab-${screenCycle}`}
          save={save}
          onComplete={() => {
            setScreen('tutorial');
            setScreenCycle((c) => c + 1);
          }}
          onSkipToMenu={
            save.hasCompletedTutorial ? () => navigateWithBlackout('home') : undefined
          }
        />
      )}

      {screen === 'tutorial' && (
        <TutorialArena
          key={`tutorial-${screenCycle}`}
          save={save}
          onComplete={handleCompleteTutorial}
          onSkip={handleCompleteTutorial}
        />
      )}

      {screen === 'home' && (
        <StartScreen
          key={`home-${screenCycle}`}
          menuTheme={save.settings.menuTheme}
          disableTransitions={save.settings.disableTransitions}
          onStart={() => navigateWithBlackout('hub')}
          onOpenSkills={() => handleOpenSkills('home')}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {screen === 'hub' && (
        <FlightHubScreen
          key={`hub-${screenCycle}`}
          save={save}
          onBackHome={() => navigateWithBlackout('home')}
          onOpenLevels={() => navigateWithBlackout('levels')}
          onOpenCustomizer={() => navigateWithBlackout('customizer')}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {screen === 'customizer' && (
        <CharacterEditorScreen
          key={`customizer-${screenCycle}`}
          save={save}
          onBack={() => navigateWithBlackout('hub')}
          onOpenSettings={() => setSettingsOpen(true)}
          onChangeColor={handleChangeCharacterColor}
        />
      )}

      {screen === 'levels' && (
        <LevelMenu
          key={`levels-${screenCycle}`}
          save={save}
          onBackHome={() => navigateWithBlackout('hub')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenSkills={() => handleOpenSkills('levels')}
          onSelectLevel={handleSelectLevel}
        />
      )}

      {screen === 'skills' && (
        <SkillTreeScreen
          key={`skills-${screenCycle}`}
          save={save}
          onBack={() => navigateWithBlackout(skillsReturnScreen)}
          onOpenSettings={() => setSettingsOpen(true)}
          onBuyDash={handleBuyDash}
          onToggleEquipDash={handleToggleEquipDash}
          onBuyCronos={handleBuyCronos}
          onToggleEquipCronos={handleToggleEquipCronos}
        />
      )}

      {screen === 'playing' && (
        <FlightArena
          key={`play-${activeLevel.id}-${screenCycle}`}
          level={activeLevel}
          save={save}
          onExitLevels={() => navigateWithBlackout('levels')}
          onExitHome={() => navigateWithBlackout('home')}
          onLevelWin={handleLevelWin}
          onProgressPct={handleProgressPct}
          onSelectLevel={handleSelectLevel}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={save.settings}
          characterColor={save.characterColor}
          onUpdate={updateSettings}
          onReplayIntro={() => {
            setSettingsOpen(false);
            navigateWithBlackout('intro');
          }}
          onReplayTutorial={() => {
            setSettingsOpen(false);
            navigateWithBlackout('tutorial');
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Portrait-Only Orientation Guard (Horizontal allowed ONLY inside Laboratory on mobile) */}
      {mobileLandscapeBlocked && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#02050c] p-6 text-center text-slate-100">
          <div className="flex h-14 w-14 items-center justify-center border border-orange-400/50 bg-[#071122] text-orange-400">
            <Smartphone className="h-7 w-7" />
          </div>
          <h2 className="font-display mt-4 text-2xl font-semibold uppercase tracking-[0.06em]">
            Gira tu móvil en vertical
          </h2>
          <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-300">
            Esta sección es vertical. El modo horizontal solo está habilitado dentro del laboratorio.
          </p>
        </div>
      )}

      {/* Fluid black screen curtain transition */}
      <div
        aria-hidden="true"
        style={{ opacity: curtainOpacity }}
        className={`pointer-events-none fixed inset-0 z-50 bg-black ${
          save.settings.disableTransitions
            ? ''
            : 'transition-opacity duration-300 ease-out'
        }`}
      />
    </div>
  );
}
