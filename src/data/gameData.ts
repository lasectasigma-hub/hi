import type { GameSettings, HudSettings, LevelConfig, SaveState } from '../types/game';

export const SAVE_STORAGE_KEY = 'nave_x_levels_save_v3';

export const DASH_SKILL_COST = 50;
export const CRONOS_SKILL_COST = 75;

export const DEFAULT_HUD_SETTINGS: HudSettings = {
  pauseButton: { xPct: 92, yPct: 7.5, scale: 1 },
  cronosButton: { xPct: 87, yPct: 84, scale: 1 },
  topStats: { xPct: 65, yPct: 7.5, scale: 1 },
};

export const DEFAULT_SETTINGS: GameSettings = {
  atmosphere: 'night',
  menuTheme: 'dark',
  renderMode: '3d',
  gridContrast: 'standard',
  countdownEnabled: true,
  showHitboxes: false,
  disableTransitions: false,
  hud: {
    pauseButton: { ...DEFAULT_HUD_SETTINGS.pauseButton },
    cronosButton: { ...DEFAULT_HUD_SETTINGS.cronosButton },
    topStats: { ...DEFAULT_HUD_SETTINGS.topStats },
  },
};

function sanitizeHudLayout(
  raw: Partial<{ xPct: number; yPct: number; scale: number }> | undefined,
  fallback: { xPct: number; yPct: number; scale: number }
) {
  const xPct =
    typeof raw?.xPct === 'number' && Number.isFinite(raw.xPct)
      ? Math.max(6, Math.min(94, raw.xPct))
      : fallback.xPct;
  const yPct =
    typeof raw?.yPct === 'number' && Number.isFinite(raw.yPct)
      ? Math.max(6, Math.min(94, raw.yPct))
      : fallback.yPct;
  const scale =
    typeof raw?.scale === 'number' && Number.isFinite(raw.scale)
      ? Math.max(0.65, Math.min(1.65, raw.scale))
      : fallback.scale;
  return { xPct, yPct, scale };
}

// Exact levels & progression from Nave: 2026 (up to Letal)
export const LEVELS: LevelConfig[] = [
  { id: 0, index: 1, code: '01', name: 'FÁCIL', cubes: 4, speed: 1.0, time: 5, pts: 7, lives: 1, unlocks: 20 },
  { id: 20, index: 2, code: '02', name: 'INTERMEDIO', cubes: 5, speed: 1.1, time: 5, pts: 15, lives: 1, unlocks: 1 },
  { id: 1, index: 3, code: '03', name: 'MEDIO', cubes: 5, speed: 1.3, time: 18, pts: 14, lives: 1, unlocks: 21 },
  { id: 21, index: 4, code: '04', name: 'CASI DIFÍCIL', cubes: 5, speed: 1.5, time: 26, pts: 18, lives: 1, unlocks: 2 },
  { id: 2, index: 5, code: '05', name: 'DIFÍCIL', cubes: 6, speed: 1.7, time: 35, pts: 21, lives: 1, unlocks: 22 },
  { id: 22, index: 6, code: '06', name: 'RESISTENTE', cubes: 7, speed: 1.9, time: 43, pts: 33, lives: 1, unlocks: 3 },
  { id: 3, index: 7, code: '07', name: 'IMPOSIBLE', cubes: 8, speed: 2.0, time: 50, pts: 42, lives: 1, unlocks: 23 },
  { id: 23, index: 8, code: '08', name: 'NIVEL X', cubes: 11, speed: 2.2, time: 60, pts: 75, lives: 1, unlocks: 4 },
  { id: 4, index: 9, code: '09', name: 'CURTIDO', cubes: 9, speed: 2.4, time: 60, pts: 63, lives: 1, unlocks: 24 },
  { id: 24, index: 10, code: '10', name: 'PESADO', cubes: 10, speed: 2.6, time: 63, pts: 58, lives: 1, unlocks: 5 },
  { id: 5, index: 11, code: '11', name: 'LETAL', cubes: 10, speed: 2.8, time: 65, pts: 70, lives: 1, isDemon: true, unlocks: null },
];

export const DEFAULT_CHARACTER_COLOR = '#183354';

export interface CharacterColorOption {
  id: string;
  name: string;
  hex: string;
}

export const CHARACTER_COLORS: CharacterColorOption[] = [
  { id: 'umbra', name: 'Azul Umbra', hex: '#183354' },
  { id: 'cobalt', name: 'Azul Cobalto', hex: '#1d4ed8' },
  { id: 'cyan', name: 'Cian Orbital', hex: '#0891b2' },
  { id: 'sky', name: 'Celeste', hex: '#38bdf8' },
  { id: 'emerald', name: 'Esmeralda', hex: '#059669' },
  { id: 'lime', name: 'Lima Neón', hex: '#65a30d' },
  { id: 'amber', name: 'Ámbar', hex: '#d97706' },
  { id: 'orange', name: 'Naranja Vector', hex: '#ea580c' },
  { id: 'crimson', name: 'Rojo Carmesí', hex: '#dc2626' },
  { id: 'rose', name: 'Rosa Neón', hex: '#e11d48' },
  { id: 'magenta', name: 'Magenta', hex: '#c026d3' },
  { id: 'purple', name: 'Morado Cronos', hex: '#7c3aed' },
  { id: 'indigo', name: 'Índigo', hex: '#4338ca' },
  { id: 'gold', name: 'Amarillo Solar', hex: '#eab308' },
  { id: 'white', name: 'Blanco Polar', hex: '#f1f5f9' },
  { id: 'silver', name: 'Plata Titanio', hex: '#94a3b8' },
  { id: 'graphite', name: 'Gris Grafito', hex: '#334155' },
  { id: 'obsidian', name: 'Obsidiana', hex: '#0f172a' },
];

function parseHexRgb(hex: string): [number, number, number] {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : DEFAULT_CHARACTER_COLOR;
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ];
}

function mixRgb(rgb: [number, number, number], target: [number, number, number], amount: number): string {
  const r = Math.round(rgb[0] + (target[0] - rgb[0]) * amount);
  const g = Math.round(rgb[1] + (target[1] - rgb[1]) * amount);
  const b = Math.round(rgb[2] + (target[2] - rgb[2]) * amount);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function deriveCubePalette(hex: string) {
  const rgb = parseHexRgb(hex);
  const luminance = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  const isBright = luminance > 0.66;

  return {
    front: mixRgb(rgb, [0, 0, 0], 0),
    top: mixRgb(rgb, [255, 255, 255], isBright ? 0.18 : 0.28),
    right: mixRgb(rgb, [0, 0, 0], 0.42),
    left: mixRgb(rgb, [0, 0, 0], 0.22),
    bottom: mixRgb(rgb, [0, 0, 0], 0.58),
    back: mixRgb(rgb, [0, 0, 0], 0.16),
    innerStroke: isBright ? '#0f172a' : '#f8fafc',
    eyeColor: isBright ? '#0f172a' : '#f8fafc',
    isBright,
  };
}

export const DEFAULT_SAVE_STATE: SaveState = {
  points: 0,
  unlockedIds: [0],
  wins: {},
  bestPct: {},
  skills: [],
  equippedSkills: [],
  characterColor: DEFAULT_CHARACTER_COLOR,
  hasCompletedTutorial: false,
  settings: {
    ...DEFAULT_SETTINGS,
    hud: {
      pauseButton: { ...DEFAULT_HUD_SETTINGS.pauseButton },
      cronosButton: { ...DEFAULT_HUD_SETTINGS.cronosButton },
      topStats: { ...DEFAULT_HUD_SETTINGS.topStats },
    },
  },
};

export function loadSaveState(): SaveState {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SAVE_STATE,
        settings: {
          ...DEFAULT_SETTINGS,
          hud: {
            pauseButton: { ...DEFAULT_HUD_SETTINGS.pauseButton },
            cronosButton: { ...DEFAULT_HUD_SETTINGS.cronosButton },
            topStats: { ...DEFAULT_HUD_SETTINGS.topStats },
          },
        },
      };
    }
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const unlockedIds = Array.isArray(parsed.unlockedIds)
      ? Array.from(new Set([0, ...parsed.unlockedIds.filter((n) => typeof n === 'number')]))
      : [0];
    const skills = Array.isArray(parsed.skills)
      ? Array.from(new Set(parsed.skills.filter((s): s is string => typeof s === 'string')))
      : [];
    const equippedSkills = Array.isArray(parsed.equippedSkills)
      ? Array.from(
          new Set(
            parsed.equippedSkills.filter(
              (s): s is string => typeof s === 'string' && skills.includes(s),
            ),
          ),
        )
      : [];
    const characterColor =
      typeof parsed.characterColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.characterColor)
        ? parsed.characterColor
        : DEFAULT_CHARACTER_COLOR;

    const rawHud = parsed.settings?.hud;

    return {
      points:
        typeof parsed.points === 'number' && Number.isFinite(parsed.points)
          ? Math.max(0, Math.floor(parsed.points))
          : 0,
      unlockedIds,
      wins: parsed.wins && typeof parsed.wins === 'object' ? parsed.wins : {},
      bestPct: parsed.bestPct && typeof parsed.bestPct === 'object' ? parsed.bestPct : {},
      skills,
      equippedSkills,
      characterColor,
      hasCompletedTutorial: Boolean(parsed.hasCompletedTutorial),
      settings: {
        atmosphere: parsed.settings?.atmosphere === 'day' ? 'day' : 'night',
        menuTheme: parsed.settings?.menuTheme === 'light' ? 'light' : 'dark',
        renderMode: parsed.settings?.renderMode === '2d' ? '2d' : '3d',
        gridContrast:
          parsed.settings?.gridContrast === 'subtle' || parsed.settings?.gridContrast === 'high'
            ? parsed.settings.gridContrast
            : 'standard',
        countdownEnabled:
          typeof parsed.settings?.countdownEnabled === 'boolean'
            ? parsed.settings.countdownEnabled
            : true,
        showHitboxes: Boolean(parsed.settings?.showHitboxes),
        disableTransitions: Boolean(parsed.settings?.disableTransitions),
        hud: {
          pauseButton: sanitizeHudLayout(rawHud?.pauseButton, DEFAULT_HUD_SETTINGS.pauseButton),
          cronosButton: sanitizeHudLayout(rawHud?.cronosButton, DEFAULT_HUD_SETTINGS.cronosButton),
          topStats: sanitizeHudLayout(rawHud?.topStats, DEFAULT_HUD_SETTINGS.topStats),
        },
      },
    };
  } catch {
    return {
      ...DEFAULT_SAVE_STATE,
      settings: {
        ...DEFAULT_SETTINGS,
        hud: {
          pauseButton: { ...DEFAULT_HUD_SETTINGS.pauseButton },
          cronosButton: { ...DEFAULT_HUD_SETTINGS.cronosButton },
          topStats: { ...DEFAULT_HUD_SETTINGS.topStats },
        },
      },
    };
  }
}

export function persistSaveState(next: SaveState): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}
