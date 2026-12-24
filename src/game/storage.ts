import { DEFAULT_TEAM_CONFIG } from './constants.ts';
import type { GameSettings, GameStats, SeatController, TeamConfig } from './types.ts';

const SETTINGS_KEY = 'guj_carrom_settings_v1';
const STATS_KEY = 'guj_carrom_stats_v1';

export function cloneTeamConfig(cfg: TeamConfig): TeamConfig {
  return {
    teamNames: [cfg.teamNames[0], cfg.teamNames[1]],
    playerNames: [cfg.playerNames[0], cfg.playerNames[1], cfg.playerNames[2], cfg.playerNames[3]],
    seatControllers: [
      cfg.seatControllers[0],
      cfg.seatControllers[1],
      cfg.seatControllers[2],
      cfg.seatControllers[3],
    ],
  };
}

function sanitizeTeamConfig(raw: unknown): TeamConfig {
  if (!raw || typeof raw !== 'object') return cloneTeamConfig(DEFAULT_TEAM_CONFIG);
  const obj = raw as Partial<TeamConfig>;
  const safeStr = (v: unknown, fallback: string, maxLen: number) => {
    if (typeof v !== 'string') return fallback;
    const trimmed = v.trim();
    return trimmed.length > 0 ? trimmed.slice(0, maxLen) : fallback;
  };
  const safeCtrl = (v: unknown): SeatController => (v === 'ai' ? 'ai' : 'human');

  const tn = Array.isArray(obj.teamNames) ? obj.teamNames : [];
  const pn = Array.isArray(obj.playerNames) ? obj.playerNames : [];
  const sc = Array.isArray(obj.seatControllers) ? obj.seatControllers : [];

  return {
    teamNames: [
      safeStr(tn[0], DEFAULT_TEAM_CONFIG.teamNames[0], 18),
      safeStr(tn[1], DEFAULT_TEAM_CONFIG.teamNames[1], 18),
    ],
    playerNames: [
      safeStr(pn[0], DEFAULT_TEAM_CONFIG.playerNames[0], 14),
      safeStr(pn[1], DEFAULT_TEAM_CONFIG.playerNames[1], 14),
      safeStr(pn[2], DEFAULT_TEAM_CONFIG.playerNames[2], 14),
      safeStr(pn[3], DEFAULT_TEAM_CONFIG.playerNames[3], 14),
    ],
    seatControllers: [
      safeCtrl(sc[0]),
      safeCtrl(sc[1]),
      safeCtrl(sc[2]),
      safeCtrl(sc[3]),
    ],
  };
}

export const DEFAULT_SETTINGS: GameSettings = {
  mode: 'ai',
  difficulty: 'medium',
  totalRounds: 3,
  soundMuted: false,
  aimGuide: true,
  teamConfig: cloneTeamConfig(DEFAULT_TEAM_CONFIG),
};

export const DEFAULT_STATS: GameStats = {
  matchesPlayed: 0,
  wins: 0,
  bestScore: 0,
  queensCovered: 0,
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SETTINGS,
        teamConfig: cloneTeamConfig(DEFAULT_TEAM_CONFIG),
      };
    }
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      mode: parsed.mode === 'pvp' || parsed.mode === 'p4' ? parsed.mode : 'ai',
      difficulty:
        parsed.difficulty === 'easy' || parsed.difficulty === 'hard'
          ? parsed.difficulty
          : 'medium',
      totalRounds:
        parsed.totalRounds === 1 || parsed.totalRounds === 5 ? parsed.totalRounds : 3,
      soundMuted: Boolean(parsed.soundMuted),
      aimGuide: parsed.aimGuide !== undefined ? Boolean(parsed.aimGuide) : true,
      teamConfig: sanitizeTeamConfig(parsed.teamConfig),
    };
  } catch {
    return {
      ...DEFAULT_SETTINGS,
      teamConfig: cloneTeamConfig(DEFAULT_TEAM_CONFIG),
    };
  }
}

export function saveSettings(settings: GameSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStats(): GameStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw) as Partial<GameStats>;
    return {
      matchesPlayed: Number.isFinite(parsed.matchesPlayed) ? Number(parsed.matchesPlayed) : 0,
      wins: Number.isFinite(parsed.wins) ? Number(parsed.wins) : 0,
      bestScore: Number.isFinite(parsed.bestScore) ? Number(parsed.bestScore) : 0,
      queensCovered: Number.isFinite(parsed.queensCovered) ? Number(parsed.queensCovered) : 0,
    };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function saveStats(stats: GameStats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}
