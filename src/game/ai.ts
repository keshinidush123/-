import {
  BASELINE_MAX_X,
  BASELINE_MIN_X,
  CENTER,
  POCKETS,
  STRIKER_RADIUS,
  getSeatStrikerPos,
  getTeamForSeat,
  isHorizontalSeat,
} from './constants.ts';
import { isStrikerOverlapping } from './physics.ts';
import type { Difficulty, Piece, SeatId } from './types.ts';

export interface AIShotPlan {
  strikerAxis: number; // Position along the seat's baseline axis (x for 0/2, y for 1/3)
  strikerX: number;
  strikerY: number;
  dirX: number;
  dirY: number;
  power: number; // 0..1
}

function segmentClear(
  pieces: Piece[],
  ax: number,
  ay: number,
  bx: number,
  by: number,
  clearanceRadius: number,
  ignoreIds: Set<string>,
): boolean {
  const vx = bx - ax;
  const vy = by - ay;
  const segLenSq = vx * vx + vy * vy;
  if (segLenSq < 1e-4) return true;

  for (const p of pieces) {
    if (p.pocketed || p.falling || ignoreIds.has(p.id)) continue;
    const t = Math.max(0, Math.min(1, ((p.x - ax) * vx + (p.y - ay) * vy) / segLenSq));
    const px = ax + t * vx;
    const py = ay + t * vy;
    const dist = Math.hypot(p.x - px, p.y - py);
    if (dist < p.radius + clearanceRadius) {
      return false;
    }
  }
  return true;
}

/**
 * Evaluates valid direct shots (and fallback tactical breaks) for an AI shooter
 * seated at ANY of the 4 board sides (0=Bottom, 1=Left, 2=Top, 3=Right).
 */
export function computeAIShot(
  pieces: Piece[],
  seat: SeatId,
  difficulty: Difficulty,
  queenOnBoard: boolean,
  needsQueenCover: boolean,
): AIShotPlan {
  const team = getTeamForSeat(seat);
  const ownKind = team === 0 ? 'white' : 'black';
  const isHoriz = isHorizontalSeat(seat);

  const ownCoins = pieces.filter((p) => !p.pocketed && !p.falling && p.kind === ownKind);
  const queenCoin = pieces.find((p) => !p.pocketed && !p.falling && p.kind === 'queen');

  const targets: Piece[] = [];
  if (queenCoin && queenOnBoard && !needsQueenCover && (ownCoins.length <= 4 || difficulty === 'hard')) {
    targets.push(queenCoin);
  }
  targets.push(...ownCoins);

  // Sample striker positions along the active seat's baseline axis
  const sampleCount = difficulty === 'hard' ? 19 : difficulty === 'medium' ? 13 : 9;
  const candidates: { axis: number; x: number; y: number }[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const axis = BASELINE_MIN_X + (i / (sampleCount - 1)) * (BASELINE_MAX_X - BASELINE_MIN_X);
    const pos = getSeatStrikerPos(seat, axis);
    if (!isStrikerOverlapping(pieces, pos.x, pos.y, STRIKER_RADIUS + 1.5)) {
      candidates.push({ axis, x: pos.x, y: pos.y });
    }
  }

  if (candidates.length === 0) {
    const centerPos = getSeatStrikerPos(seat, CENTER);
    candidates.push({ axis: CENTER, x: centerPos.x, y: centerPos.y });
  }

  // Forward inward unit direction for this seat
  const fwdX = seat === 1 ? 1 : seat === 3 ? -1 : 0;
  const fwdY = seat === 0 ? -1 : seat === 2 ? 1 : 0;

  let bestScore = -Infinity;
  let bestPlan: AIShotPlan | null = null;

  for (const target of targets) {
    const isQueenBonus = target.kind === 'queen' ? 1.35 : 1.0;

    for (const pocket of POCKETS) {
      const tpX = pocket.x - target.x;
      const tpY = pocket.y - target.y;
      const tpDist = Math.hypot(tpX, tpY);
      if (tpDist < 1) continue;
      const uX = tpX / tpDist;
      const uY = tpY / tpDist;

      const contactDist = target.radius + STRIKER_RADIUS;
      const ghostX = target.x - uX * contactDist;
      const ghostY = target.y - uY * contactDist;

      const ignoreBoth = new Set<string>(['striker', target.id]);
      if (!segmentClear(pieces, target.x, target.y, pocket.x, pocket.y, target.radius * 0.92, ignoreBoth)) {
        continue;
      }

      for (const c of candidates) {
        const sgX = ghostX - c.x;
        const sgY = ghostY - c.y;
        const sgDist = Math.hypot(sgX, sgY);
        if (sgDist < 28) continue;

        const shotDirX = sgX / sgDist;
        const shotDirY = sgY / sgDist;

        const cutCos = shotDirX * uX + shotDirY * uY;
        if (cutCos < 0.28) continue;

        if (!segmentClear(pieces, c.x, c.y, ghostX, ghostY, STRIKER_RADIUS * 0.88, ignoreBoth)) {
          continue;
        }

        let score = cutCos * 120 * isQueenBonus;
        score -= tpDist * 0.14;
        score -= sgDist * 0.08;

        // Prefer forward shots away from own baseline
        const fwdDot = shotDirX * fwdX + shotDirY * fwdY;
        if (fwdDot > 0.05) score += 28;
        else if (difficulty === 'easy') score -= 45;

        // Prefer pockets on the far half of the board relative to shooter
        const pocketFwd = (pocket.x - CENTER) * fwdX + (pocket.y - CENTER) * fwdY;
        if (pocketFwd > 0) score += 16;

        const noise = difficulty === 'easy' ? Math.random() * 55 : difficulty === 'medium' ? Math.random() * 18 : 0;
        if (score + noise > bestScore) {
          bestScore = score + noise;
          const basePower = 0.44 + (sgDist + tpDist) / 1450 + (1 - cutCos) * 0.18;
          bestPlan = {
            strikerAxis: c.axis,
            strikerX: c.x,
            strikerY: c.y,
            dirX: shotDirX,
            dirY: shotDirY,
            power: Math.max(0.42, Math.min(0.95, basePower)),
          };
        }
      }
    }
  }

  // Fallback tactical break/nudge
  if (!bestPlan) {
    const fallbackTarget = targets[Math.floor(Math.random() * targets.length)] ?? { x: CENTER, y: CENTER };
    const mid = candidates[Math.floor(candidates.length / 2)] ?? candidates[0];
    const dx = fallbackTarget.x - mid.x;
    const dy = fallbackTarget.y - mid.y;
    const len = Math.hypot(dx, dy) || 1;
    bestPlan = {
      strikerAxis: mid.axis,
      strikerX: mid.x,
      strikerY: mid.y,
      dirX: dx / len,
      dirY: dy / len,
      power: 0.78 + Math.random() * 0.18,
    };
  }

  // Guard axis orientation cleanly
  void isHoriz;

  const angleSpread =
    difficulty === 'easy' ? 0.135 : difficulty === 'medium' ? 0.048 : 0.012;
  const powerSpread =
    difficulty === 'easy' ? 0.16 : difficulty === 'medium' ? 0.07 : 0.025;

  const angle = Math.atan2(bestPlan.dirY, bestPlan.dirX) + (Math.random() - 0.5) * 2 * angleSpread;
  const power = Math.max(0.36, Math.min(1, bestPlan.power + (Math.random() - 0.5) * 2 * powerSpread));

  return {
    strikerAxis: bestPlan.strikerAxis,
    strikerX: bestPlan.strikerX,
    strikerY: bestPlan.strikerY,
    dirX: Math.cos(angle),
    dirY: Math.sin(angle),
    power,
  };
}
