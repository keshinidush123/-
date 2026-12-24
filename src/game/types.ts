export type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'ROUND_SUMMARY' | 'GAME_OVER';

export type GameMode = 'ai' | 'pvp' | 'p4';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type PlayerId = 0 | 1; // 0 = White team (Team 1), 1 = Black team (Team 2)

export type SeatId = 0 | 1 | 2 | 3; // 0=Bottom(White), 1=Left(Black), 2=Top(White), 3=Right(Black)

export type SeatController = 'human' | 'ai';

export interface TeamConfig {
  teamNames: [string, string]; // [Team 1 (White), Team 2 (Black)]
  playerNames: [string, string, string, string]; // [Seat 0, Seat 1, Seat 2, Seat 3]
  seatControllers: [SeatController, SeatController, SeatController, SeatController];
}

export type CoinKind = 'white' | 'black' | 'queen' | 'striker';

export type TurnPhase =
  | 'PLACE_AIM'      // Current player is positioning striker or aiming
  | 'AI_THINKING'    // Bot is evaluating shot
  | 'AI_SLIDING'     // Bot smoothly moves striker along baseline
  | 'AI_AIMING'      // Bot shows brief telegraph pullback before shooting
  | 'SHOT_RUNNING'   // Physics simulation active until all pieces settle
  | 'SETTLING';      // Brief pause while resolving turn rules

export interface Vec2 {
  x: number;
  y: number;
}

export interface Piece {
  id: string;
  kind: CoinKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  rotation: number;
  angularVelocity: number;
  pocketed: boolean;
  falling: boolean;       // True while animating down into corner pocket
  fallProgress: number;   // 0..1
  fallPocketX: number;
  fallPocketY: number;
  alpha: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface ShotResult {
  pocketedWhite: number;
  pocketedBlack: number;
  pocketedQueen: boolean;
  pocketedStriker: boolean;
}

export interface RoundSummary {
  round: number;
  winner: PlayerId;
  winnerName: string;
  pointsAwarded: number;
  opponentCoinsLeft: number;
  queenBonus: boolean;
  queenOwner: PlayerId | null;
  reason: 'cleared' | 'forfeit';
}

export interface GameStats {
  matchesPlayed: number;
  wins: number;
  bestScore: number;
  queensCovered: number;
}

export interface GameSettings {
  mode: GameMode;
  difficulty: Difficulty;
  totalRounds: 1 | 3 | 5;
  soundMuted: boolean;
  aimGuide: boolean;
  teamConfig: TeamConfig;
}

export interface HudSnapshot {
  screen: GameScreen;
  mode: GameMode;
  difficulty: Difficulty;
  round: number;
  totalRounds: number;
  currentPlayer: PlayerId; // Active team: 0 = White, 1 = Black
  currentSeat: SeatId;     // Physical seat around board (0=Bottom, 1=Left, 2=Top, 3=Right)
  teamConfig: TeamConfig;
  turnPhase: TurnPhase;
  strikerNormalizedX: number; // 0..1 along current baseline
  strikerBlocked: boolean;
  whiteRemaining: number;
  blackRemaining: number;
  queenState: 'board' | 'pending_0' | 'pending_1' | 'covered_0' | 'covered_1';
  scores: [number, number];
  fouls: [number, number];
  penaltyDue: [number, number];
  message: string;
  roundSummary: RoundSummary | null;
  matchWinner: PlayerId | 'draw' | null;
  soundMuted: boolean;
  aimGuide: boolean;
  isPulling: boolean;
  pullPower: number; // 0..1
  stats: GameStats;
}
