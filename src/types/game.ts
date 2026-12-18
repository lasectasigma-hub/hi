export type ScreenId =
  | 'intro'
  | 'lab'
  | 'tutorial'
  | 'home'
  | 'hub'
  | 'levels'
  | 'customizer'
  | 'playing'
  | 'skills';

export type AtmosphereMode = 'night' | 'day';
export type MenuTheme = 'dark' | 'light';
export type RenderMode = '3d' | '2d';
export type GridContrast = 'subtle' | 'standard' | 'high';

export interface HudElementLayout {
  xPct: number;
  yPct: number;
  scale: number;
}

export interface HudSettings {
  pauseButton: HudElementLayout;
  cronosButton: HudElementLayout;
  topStats: HudElementLayout;
}

export interface GameSettings {
  atmosphere: AtmosphereMode;
  menuTheme: MenuTheme;
  renderMode: RenderMode;
  gridContrast: GridContrast;
  countdownEnabled: boolean;
  showHitboxes: boolean;
  disableTransitions: boolean;
  hud: HudSettings;
}

export interface LevelConfig {
  id: number;
  index: number;
  code: string;
  name: string;
  cubes: number;
  speed: number;
  time: number;
  pts: number;
  lives: number;
  isDemon?: boolean;
  unlocks: number | null;
}

export interface SaveState {
  points: number;
  unlockedIds: number[];
  wins: Record<number, number>;
  bestPct: Record<number, number>;
  skills: string[];
  equippedSkills: string[];
  characterColor: string;
  hasCompletedTutorial: boolean;
  settings: GameSettings;
}
