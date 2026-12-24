import type { CoinKind, Piece, PlayerId, SeatId, TeamConfig } from './types.ts';

// Logical board coordinate space (rendered scaled to DPR on canvas)
export const BOARD_SIZE = 740;
export const FRAME_WIDTH = 44;
export const PLAY_MIN = FRAME_WIDTH; // 44
export const PLAY_MAX = BOARD_SIZE - FRAME_WIDTH; // 696
export const PLAY_SIZE = PLAY_MAX - PLAY_MIN; // 652
export const CENTER = BOARD_SIZE / 2; // 370

export const COIN_RADIUS = 13.5;
export const STRIKER_RADIUS = 18.2;
export const POCKET_RADIUS = 27.5;
export const POCKET_INSET = 24;

export const POCKETS = [
  { x: PLAY_MIN + POCKET_INSET, y: PLAY_MIN + POCKET_INSET }, // Top-left
  { x: PLAY_MAX - POCKET_INSET, y: PLAY_MIN + POCKET_INSET }, // Top-right
  { x: PLAY_MAX - POCKET_INSET, y: PLAY_MAX - POCKET_INSET }, // Bottom-right
  { x: PLAY_MIN + POCKET_INSET, y: PLAY_MAX - POCKET_INSET }, // Bottom-left
] as const;

// Baseline geometry (authentic double lines with red moon end-circles)
export const BASELINE_OFFSET = 104;
export const BASELINE_HALF_GAP = 18; // Distance between the two parallel lines = 36 (fits striker)
export const BASELINE_END_INSET = 114; // From playing edge

export const BASELINE_MIN_X = PLAY_MIN + BASELINE_END_INSET; // 158
export const BASELINE_MAX_X = PLAY_MAX - BASELINE_END_INSET; // 582

export function getBaselineY(player: PlayerId): number {
  return player === 0 ? PLAY_MAX - BASELINE_OFFSET : PLAY_MIN + BASELINE_OFFSET;
}

export function getTeamForSeat(seat: SeatId): PlayerId {
  return seat === 0 || seat === 2 ? 0 : 1;
}

export function isHorizontalSeat(seat: SeatId): boolean {
  return seat === 0 || seat === 2;
}

/**
 * Returns the fixed coordinate (y for bottom/top, x for left/right) for a seat's baseline.
 */
export function getSeatBaselineCoord(seat: SeatId): number {
  if (seat === 0) return PLAY_MAX - BASELINE_OFFSET; // Bottom
  if (seat === 1) return PLAY_MIN + BASELINE_OFFSET; // Left
  if (seat === 2) return PLAY_MIN + BASELINE_OFFSET; // Top
  return PLAY_MAX - BASELINE_OFFSET;                 // Right
}

export function getSeatStrikerPos(seat: SeatId, axisCoord: number): { x: number; y: number } {
  const clamped = Math.max(BASELINE_MIN_X, Math.min(BASELINE_MAX_X, axisCoord));
  if (isHorizontalSeat(seat)) {
    return { x: clamped, y: getSeatBaselineCoord(seat) };
  }
  return { x: getSeatBaselineCoord(seat), y: clamped };
}

// Center decorative radii
export const CENTER_OUTER_RADIUS = 74;
export const CENTER_INNER_RADIUS = 17.5;

// Physics constants (tuned for silky boric-powder Carrom feel)
export const SUBSTEPS = 8;
export const FIXED_MAX_DT = 0.05;
export const COIN_MASS = 1.0;
export const STRIKER_MASS = 1.65;
export const RESTITUTION_PIECE = 0.84;
export const RESTITUTION_STRIKER = 0.8;
export const RESTITUTION_WALL = 0.72;
export const FRICTION_DECEL = 330; // px/s² linear sliding friction (smooth glide!)
export const VELOCITY_DRAG = 0.996; // subtle per-step air/felt damping
export const STOP_SPEED = 7.5;
export const MAX_PULL_DISTANCE = 152;
export const MIN_PULL_DISTANCE = 16;
export const MAX_SHOT_SPEED = 1480;

// Colors matched to classic heirloom Indian Carrom board
export const PALETTE = {
  tableDark: '#140F0C',
  frameOuter: '#2A1710',
  frameMid: '#4A281B',
  frameInner: '#361C12',
  frameHighlight: '#7A4C31',
  brass: '#C99A45',
  brassBright: '#E5BD72',
  surfaceBase: '#EED9B5',
  surfaceVignette: 'rgba(130, 88, 42, 0.22)',
  inkDark: '#1E1916',
  inkCrimson: '#B83227',
  inkCrimsonBright: '#D94336',
  pocketVoid: '#0B0806',
  pocketRim: '#2B1B12',
  coinWhiteTop: '#FAF0DC',
  coinWhiteMid: '#E3CFA9',
  coinWhiteRim: '#B99C6B',
  coinBlackTop: '#3E3A36',
  coinBlackMid: '#24211E',
  coinBlackRim: '#110F0D',
  queenTop: '#D94A3D',
  queenMid: '#AE2B20',
  queenRim: '#6E1710',
  strikerTop: '#FFF9EF',
  strikerMid: '#E7D8BD',
  strikerRim: '#AE9063',
  guideLine: 'rgba(30, 25, 22, 0.55)',
  guideLineDanger: 'rgba(184, 50, 39, 0.78)',
} as const;

export const PLAYER_NAMES_AI: [string, string] = ['તમે', 'કમ્પ્યુટર'];
export const PLAYER_NAMES_PVP: [string, string] = ['ખેલાડી ૧', 'ખેલાડી ૨'];
export const TEAM_NAMES_P4: [string, string] = ['ટીમ ૧ (૧·૩)', 'ટીમ ૨ (૨·૪)'];
export const SEAT_NAMES_P4: Record<SeatId, string> = {
  0: 'ખેલાડી ૧',
  1: 'ખેલાડી ૨',
  2: 'ખેલાડી ૩',
  3: 'ખેલાડી ૪',
};
export const SEAT_SIDE_LABELS: Record<SeatId, string> = {
  0: 'નીચે',
  1: 'ડાબે',
  2: 'ઉપર',
  3: 'જમણે',
};

export const DEFAULT_TEAM_CONFIG: TeamConfig = {
  teamNames: ['ટીમ ૧', 'ટીમ ૨'],
  playerNames: ['ખેલાડી ૧', 'ખેલાડી ૨', 'ખેલાડી ૩', 'ખેલાડી ૪'],
  seatControllers: ['human', 'human', 'human', 'human'],
};

export const DIFFICULTY_LABELS: Record<'easy' | 'medium' | 'hard', string> = {
  easy: 'સરળ',
  medium: 'મધ્યમ',
  hard: 'કઠિન',
};

/**
 * Generates an authentic, tightly packed symmetric 19-coin hexagonal break rack:
 * - 1 Red Queen at center
 * - 6 inner ring coins (3 white, 3 black alternating)
 * - 12 outer ring coins (6 white, 6 black alternating)
 * Total: 1 Queen + 9 White + 9 Black = 19 coins.
 */
export function createInitialPieces(startingPlayer: PlayerId = 0): Piece[] {
  const pieces: Piece[] = [];
  const d = COIN_RADIUS * 2 + 0.55; // tiny spacing to prevent initial overlap jitter

  // Center Queen
  pieces.push(makePiece('queen', 'queen', CENTER, CENTER));

  // Ring 1: 6 coins around center (at 30°, 90°, 150°, 210°, 270°, 330° so vertical column aligns with players)
  const ring1Kinds: CoinKind[] = ['white', 'black', 'white', 'black', 'white', 'black'];
  let wCount = 0;
  let bCount = 0;

  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 6) + (i * Math.PI) / 3;
    const x = CENTER + Math.cos(angle) * d;
    const y = CENTER + Math.sin(angle) * d;
    const kind = ring1Kinds[i];
    const idx = kind === 'white' ? ++wCount : ++bCount;
    pieces.push(makePiece(`${kind}_${idx}`, kind, x, y));
  }

  // Ring 2: 6 corner vertices + 6 edge midpoints (hexagonal grid)
  // Corners at radius = 2*d along the same 6 directions
  const ring2Corners: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 6) + (i * Math.PI) / 3;
    ring2Corners.push({
      x: CENTER + Math.cos(angle) * (d * 2),
      y: CENTER + Math.sin(angle) * (d * 2),
    });
  }

  // Walk around perimeter: vertex i -> midpoint between vertex i and i+1
  // Classic visual Y-cluster pattern uses 6 white on corners and 6 black on edges
  for (let i = 0; i < 6; i++) {
    const c1 = ring2Corners[i];
    const c2 = ring2Corners[(i + 1) % 6];

    // Vertex coin (white)
    pieces.push(makePiece(`white_${++wCount}`, 'white', c1.x, c1.y));

    // Midpoint coin (black)
    const mx = (c1.x + c2.x) / 2;
    const my = (c1.y + c2.y) / 2;
    pieces.push(makePiece(`black_${++bCount}`, 'black', mx, my));
  }

  // Striker on starting player's baseline
  pieces.push(makePiece('striker', 'striker', CENTER, getBaselineY(startingPlayer)));

  return pieces;
}

export function makePiece(id: string, kind: CoinKind, x: number, y: number): Piece {
  const isStriker = kind === 'striker';
  return {
    id,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: isStriker ? STRIKER_RADIUS : COIN_RADIUS,
    mass: isStriker ? STRIKER_MASS : COIN_MASS,
    rotation: Math.random() * Math.PI * 2,
    angularVelocity: 0,
    pocketed: false,
    falling: false,
    fallProgress: 0,
    fallPocketX: 0,
    fallPocketY: 0,
    alpha: 1,
  };
}
