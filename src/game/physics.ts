import {
  CENTER,
  COIN_RADIUS,
  FRICTION_DECEL,
  PLAY_MAX,
  PLAY_MIN,
  POCKETS,
  POCKET_RADIUS,
  RESTITUTION_PIECE,
  RESTITUTION_STRIKER,
  RESTITUTION_WALL,
  STOP_SPEED,
  SUBSTEPS,
  VELOCITY_DRAG,
} from './constants.ts';
import type { Piece, ShotResult } from './types.ts';

export interface PhysicsCallbacks {
  onCoinCollision: (x: number, y: number, intensity: number, includesStriker: boolean) => void;
  onWallCollision: (x: number, y: number, intensity: number) => void;
  onPocketed: (piece: Piece, pocketX: number, pocketY: number) => void;
}

export interface AimPrediction {
  hitPointX: number;
  hitPointY: number;
  hitPiece: Piece | null;
  targetDirX: number;
  targetDirY: number;
}

/**
 * Advances all pieces by dt using fixed sub-steps to prevent tunneling on hard breaks.
 * Returns true if any piece is still moving or falling into a pocket.
 */
export function stepPhysics(
  pieces: Piece[],
  dt: number,
  shotResult: ShotResult,
  callbacks: PhysicsCallbacks,
): boolean {
  const subDt = dt / SUBSTEPS;
  let anyActive = false;

  for (let s = 0; s < SUBSTEPS; s++) {
    // 1. Integrate positions & friction
    for (const p of pieces) {
      if (p.pocketed) continue;

      if (p.falling) {
        p.fallProgress = Math.min(1, p.fallProgress + subDt * 4.4);
        // Pull smoothly toward pocket center
        p.x += (p.fallPocketX - p.x) * Math.min(1, subDt * 18);
        p.y += (p.fallPocketY - p.y) * Math.min(1, subDt * 18);
        p.alpha = Math.max(0, 1 - p.fallProgress);
        if (p.fallProgress >= 1) {
          p.pocketed = true;
          p.falling = false;
          p.vx = 0;
          p.vy = 0;
        } else {
          anyActive = true;
        }
        continue;
      }

      const speed = Math.hypot(p.vx, p.vy);
      if (speed > 0) {
        p.x += p.vx * subDt;
        p.y += p.vy * subDt;
        p.rotation += p.angularVelocity * subDt;

        // Smooth boric-powder linear friction + tiny drag
        const decel = FRICTION_DECEL * (p.kind === 'striker' ? 0.92 : 1.0);
        const newSpeed = Math.max(0, speed - decel * subDt) * Math.pow(VELOCITY_DRAG, subDt * 60);

        if (newSpeed < STOP_SPEED) {
          p.vx = 0;
          p.vy = 0;
          p.angularVelocity *= 0.6;
          if (Math.abs(p.angularVelocity) < 0.05) p.angularVelocity = 0;
        } else {
          const scale = newSpeed / speed;
          p.vx *= scale;
          p.vy *= scale;
          p.angularVelocity *= 0.985;
          anyActive = true;
        }
      }
    }

    // 2. Check pocket captures (before wall bounce so coins slide into corners naturally)
    for (const p of pieces) {
      if (p.pocketed || p.falling) continue;
      for (const pocket of POCKETS) {
        const dx = p.x - pocket.x;
        const dy = p.y - pocket.y;
        const dist = Math.hypot(dx, dy);
        // Authentic pocket lip pull: capture when center crosses well inside hole opening
        const captureRadius = POCKET_RADIUS - (p.kind === 'striker' ? 3.5 : 1.5);
        if (dist < captureRadius) {
          p.falling = true;
          p.fallProgress = 0;
          p.fallPocketX = pocket.x;
          p.fallPocketY = pocket.y;
          p.vx = 0;
          p.vy = 0;
          anyActive = true;

          if (p.kind === 'white') shotResult.pocketedWhite++;
          else if (p.kind === 'black') shotResult.pocketedBlack++;
          else if (p.kind === 'queen') shotResult.pocketedQueen = true;
          else if (p.kind === 'striker') shotResult.pocketedStriker = true;

          callbacks.onPocketed(p, pocket.x, pocket.y);
          break;
        }
        // Subtle inward bevel rim pull when hanging on the edge of the pocket
        if (dist < POCKET_RADIUS + p.radius * 0.65 && dist > 0.001) {
          const pull = (1 - (dist - captureRadius) / (POCKET_RADIUS + p.radius)) * 180;
          if (pull > 0) {
            p.vx -= (dx / dist) * pull * subDt;
            p.vy -= (dy / dist) * pull * subDt;
          }
        }
      }
    }

    // 3. Wall cushion collisions
    for (const p of pieces) {
      if (p.pocketed || p.falling) continue;

      let hitWall = false;
      let hitIntensity = 0;

      if (p.x - p.radius < PLAY_MIN) {
        p.x = PLAY_MIN + p.radius;
        hitIntensity = Math.max(hitIntensity, Math.abs(p.vx) / 900);
        p.vx = Math.abs(p.vx) * RESTITUTION_WALL;
        hitWall = true;
      } else if (p.x + p.radius > PLAY_MAX) {
        p.x = PLAY_MAX - p.radius;
        hitIntensity = Math.max(hitIntensity, Math.abs(p.vx) / 900);
        p.vx = -Math.abs(p.vx) * RESTITUTION_WALL;
        hitWall = true;
      }

      if (p.y - p.radius < PLAY_MIN) {
        p.y = PLAY_MIN + p.radius;
        hitIntensity = Math.max(hitIntensity, Math.abs(p.vy) / 900);
        p.vy = Math.abs(p.vy) * RESTITUTION_WALL;
        hitWall = true;
      } else if (p.y + p.radius > PLAY_MAX) {
        p.y = PLAY_MAX - p.radius;
        hitIntensity = Math.max(hitIntensity, Math.abs(p.vy) / 900);
        p.vy = -Math.abs(p.vy) * RESTITUTION_WALL;
        hitWall = true;
      }

      if (hitWall && hitIntensity > 0.06 && s === 0) {
        callbacks.onWallCollision(p.x, p.y, Math.min(1, hitIntensity));
      }
    }

    // 4. Pairwise elastic circle-circle collisions
    const count = pieces.length;
    for (let i = 0; i < count; i++) {
      const a = pieces[i];
      if (a.pocketed || a.falling) continue;

      for (let j = i + 1; j < count; j++) {
        const b = pieces[j];
        if (b.pocketed || b.falling) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius;
        const distSq = dx * dx + dy * dy;

        if (distSq >= minDist * minDist || distSq < 0.000001) continue;

        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;

        // Positional correction (prevent overlap sinking)
        const overlap = minDist - dist;
        const invMassA = 1 / a.mass;
        const invMassB = 1 / b.mass;
        const totalInvMass = invMassA + invMassB;

        const corr = (overlap / totalInvMass) * 0.92;
        a.x -= nx * corr * invMassA;
        a.y -= ny * corr * invMassA;
        b.x += nx * corr * invMassB;
        b.y += ny * corr * invMassB;

        // Relative velocity along normal
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;

        // Only resolve if approaching
        if (velAlongNormal > 0) continue;

        const includesStriker = a.kind === 'striker' || b.kind === 'striker';
        const restitution = includesStriker ? RESTITUTION_STRIKER : RESTITUTION_PIECE;
        const jImpulse = (-(1 + restitution) * velAlongNormal) / totalInvMass;

        const ix = jImpulse * nx;
        const iy = jImpulse * ny;

        a.vx -= ix * invMassA;
        a.vy -= iy * invMassA;
        b.vx += ix * invMassB;
        b.vy += iy * invMassB;

        // Subtle tangential spin for wooden authenticity
        const tx = -ny;
        const ty = nx;
        const vt = rvx * tx + rvy * ty;
        const spinKick = vt * 0.015;
        a.angularVelocity += spinKick;
        b.angularVelocity -= spinKick;

        const impactIntensity = Math.min(1, Math.abs(velAlongNormal) / 760);
        if (impactIntensity > 0.04) {
          const contactX = a.x + nx * a.radius;
          const contactY = a.y + ny * a.radius;
          callbacks.onCoinCollision(contactX, contactY, impactIntensity, includesStriker);
        }
      }
    }
  }

  return anyActive;
}

/**
 * Checks whether the striker overlaps any active coin on the board.
 */
export function isStrikerOverlapping(pieces: Piece[], sx: number, sy: number, strikerRadius: number): boolean {
  for (const p of pieces) {
    if (p.pocketed || p.falling || p.kind === 'striker') continue;
    const minDist = p.radius + strikerRadius + 1.5;
    const dx = p.x - sx;
    const dy = p.y - sy;
    if (dx * dx + dy * dy < minDist * minDist) {
      return true;
    }
  }
  return false;
}

/**
 * Finds the closest non-overlapping point to the board center to return the Queen or penalty coins.
 */
export function findNearestFreeSpot(pieces: Piece[], radius: number = COIN_RADIUS): { x: number; y: number } {
  const isFree = (x: number, y: number): boolean => {
    if (
      x - radius < PLAY_MIN + 20 ||
      x + radius > PLAY_MAX - 20 ||
      y - radius < PLAY_MIN + 20 ||
      y + radius > PLAY_MAX - 20
    ) {
      return false;
    }
    for (const p of pieces) {
      if (p.pocketed || p.falling || p.kind === 'striker') continue;
      const minDist = p.radius + radius + 1.8;
      const dx = p.x - x;
      const dy = p.y - y;
      if (dx * dx + dy * dy < minDist * minDist) return false;
    }
    return true;
  };

  if (isFree(CENTER, CENTER)) return { x: CENTER, y: CENTER };

  // Spiral search outward from center
  for (let dist = 8; dist <= 220; dist += 6) {
    const steps = Math.max(12, Math.floor((Math.PI * 2 * dist) / 10));
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      const x = CENTER + Math.cos(angle) * dist;
      const y = CENTER + Math.sin(angle) * dist;
      if (isFree(x, y)) return { x, y };
    }
  }
  return { x: CENTER, y: CENTER };
}

/**
 * Sweeps the striker along unit direction (dirX, dirY) to find the first coin or wall impact
 * for an accurate ghost-ball aim guide.
 */
export function predictShotPath(
  pieces: Piece[],
  startX: number,
  startY: number,
  dirX: number,
  dirY: number,
  strikerRadius: number,
  maxDistance: number = 460,
): AimPrediction {
  let closestT = maxDistance;
  let hitPiece: Piece | null = null;

  // 1. Check wall intersections
  if (dirX < -1e-5) closestT = Math.min(closestT, (PLAY_MIN + strikerRadius - startX) / dirX);
  if (dirX > 1e-5) closestT = Math.min(closestT, (PLAY_MAX - strikerRadius - startX) / dirX);
  if (dirY < -1e-5) closestT = Math.min(closestT, (PLAY_MIN + strikerRadius - startY) / dirY);
  if (dirY > 1e-5) closestT = Math.min(closestT, (PLAY_MAX - strikerRadius - startY) / dirY);

  // 2. Check ray vs expanded coin circles
  for (const p of pieces) {
    if (p.pocketed || p.falling || p.kind === 'striker') continue;
    const sumR = strikerRadius + p.radius;
    const fx = startX - p.x;
    const fy = startY - p.y;
    const b = 2 * (fx * dirX + fy * dirY);
    const c = fx * fx + fy * fy - sumR * sumR;
    const disc = b * b - 4 * c;
    if (disc < 0) continue;
    const t = (-b - Math.sqrt(disc)) / 2;
    if (t > 1 && t < closestT) {
      closestT = t;
      hitPiece = p;
    }
  }

  const hitPointX = startX + dirX * Math.max(0, closestT);
  const hitPointY = startY + dirY * Math.max(0, closestT);

  if (hitPiece) {
    const tdx = hitPiece.x - hitPointX;
    const tdy = hitPiece.y - hitPointY;
    const len = Math.hypot(tdx, tdy) || 1;
    return {
      hitPointX,
      hitPointY,
      hitPiece,
      targetDirX: tdx / len,
      targetDirY: tdy / len,
    };
  }

  return {
    hitPointX,
    hitPointY,
    hitPiece: null,
    targetDirX: 0,
    targetDirY: 0,
  };
}
