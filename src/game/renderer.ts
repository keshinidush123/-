import {
  BASELINE_HALF_GAP,
  BASELINE_MAX_X,
  BASELINE_MIN_X,
  BOARD_SIZE,
  CENTER,
  CENTER_INNER_RADIUS,
  CENTER_OUTER_RADIUS,
  COIN_RADIUS,
  MAX_PULL_DISTANCE,
  MIN_PULL_DISTANCE,
  PALETTE,
  PLAY_MAX,
  PLAY_MIN,
  PLAY_SIZE,
  POCKETS,
  POCKET_RADIUS,
  SEAT_NAMES_P4,
  STRIKER_RADIUS,
  getBaselineY,
  getSeatBaselineCoord,
  isHorizontalSeat,
} from './constants.ts';
import { predictShotPath } from './physics.ts';
import type { CoinKind, FloatingText, Particle, Piece, PlayerId, SeatController, SeatId } from './types.ts';

export interface RenderState {
  pieces: Piece[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  currentPlayer: PlayerId;
  currentSeat: SeatId;
  isFourPlayer: boolean;
  seatNames: [string, string, string, string];
  seatControllers: [SeatController, SeatController, SeatController, SeatController];
  showStrikerControls: boolean;
  strikerBlocked: boolean;
  isPulling: boolean;
  pullDirX: number; // unit vector of SHOT direction (opposite pull)
  pullDirY: number;
  pullDistance: number;
  aimGuide: boolean;
  shakeX: number;
  shakeY: number;
  isTitleShowcase: boolean;
  timeSec: number;
}

const WOOD_TEXTURE_URL = '/src/assets/images/carrom_plywood_grain_1798108840641.jpg';

export class CarromRenderer {
  private staticCanvas: HTMLCanvasElement;
  private spriteCache: Partial<Record<CoinKind, HTMLCanvasElement>> = {};
  private woodImg: HTMLImageElement | null = null;
  private woodLoaded = false;
  private staticReady = false;

  constructor() {
    this.staticCanvas = document.createElement('canvas');
    this.staticCanvas.width = BOARD_SIZE * 2;
    this.staticCanvas.height = BOARD_SIZE * 2;
    this.buildCoinSprites();
    this.loadWoodTexture();
    this.buildStaticBoard();
  }

  private buildCoinSprites() {
    const kinds: { kind: CoinKind; radius: number }[] = [
      { kind: 'white', radius: COIN_RADIUS },
      { kind: 'black', radius: COIN_RADIUS },
      { kind: 'queen', radius: COIN_RADIUS },
      { kind: 'striker', radius: STRIKER_RADIUS },
    ];
    const scale = 3; // Crisp supersampled sprites for sharp retina rendering

    for (const { kind, radius } of kinds) {
      const pad = 3;
      const size = Math.ceil((radius + pad) * 2 * scale);
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      if (!ctx) continue;

      ctx.save();
      ctx.setTransform(scale, 0, 0, scale, size / 2, size / 2);
      this.paintPieceVector(ctx, kind, radius);
      ctx.restore();

      this.spriteCache[kind] = c;
    }
  }

  private loadWoodTexture() {
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.woodImg = img;
      this.woodLoaded = true;
      this.buildStaticBoard();
    };
    img.onerror = () => {
      // Fallback gracefully to procedural birch gradient already drawn
      this.woodLoaded = false;
    };
    img.src = WOOD_TEXTURE_URL;
  }

  private buildStaticBoard() {
    const ctx = this.staticCanvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE);

    // 1. Rosewood outer frame with mitered corners
    this.drawOuterFrame(ctx);

    // 2. Birch plywood playing surface
    this.drawPlayingSurface(ctx);

    // 3. Classic inlaid Carrom markings
    this.drawBoardMarkings(ctx);

    // 4. Four corner carved pockets with dark woven net
    this.drawPockets(ctx);

    // 5. Inner wooden lip shadow for physical depth
    this.drawInnerShadow(ctx);

    ctx.restore();
    this.staticReady = true;
  }

  private drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  private drawOuterFrame(ctx: CanvasRenderingContext2D) {
    const r = 24;
    this.drawRoundedRect(ctx, 0, 0, BOARD_SIZE, BOARD_SIZE, r);
    const frameGrad = ctx.createLinearGradient(0, 0, BOARD_SIZE, BOARD_SIZE);
    frameGrad.addColorStop(0, '#5A3222');
    frameGrad.addColorStop(0.28, '#3F2217');
    frameGrad.addColorStop(0.7, '#2E1810');
    frameGrad.addColorStop(1, '#21110B');
    ctx.fillStyle = frameGrad;
    ctx.fill();

    // Subtle wood grain sheen bands on frame
    ctx.save();
    this.drawRoundedRect(ctx, 0, 0, BOARD_SIZE, BOARD_SIZE, r);
    ctx.clip();
    ctx.strokeStyle = 'rgba(229, 189, 114, 0.06)';
    ctx.lineWidth = 2;
    for (let i = -BOARD_SIZE; i < BOARD_SIZE * 2; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 20, BOARD_SIZE);
      ctx.stroke();
    }

    // Miter joint lines at all 4 corners
    ctx.strokeStyle = 'rgba(10, 5, 3, 0.55)';
    ctx.lineWidth = 1.6;
    const corners: [number, number, number, number][] = [
      [0, 0, PLAY_MIN, PLAY_MIN],
      [BOARD_SIZE, 0, PLAY_MAX, PLAY_MIN],
      [BOARD_SIZE, BOARD_SIZE, PLAY_MAX, PLAY_MAX],
      [0, BOARD_SIZE, PLAY_MIN, PLAY_MAX],
    ];
    for (const [x1, y1, x2, y2] of corners) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Subtle antique brass corner pins
    ctx.fillStyle = PALETTE.brass;
    const pinOffset = 18;
    const pins: [number, number][] = [
      [pinOffset, pinOffset],
      [BOARD_SIZE - pinOffset, pinOffset],
      [BOARD_SIZE - pinOffset, BOARD_SIZE - pinOffset],
      [pinOffset, BOARD_SIZE - pinOffset],
    ];
    for (const [px, py] of pins) {
      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 240, 200, 0.6)';
      ctx.beginPath();
      ctx.arc(px - 0.8, py - 0.8, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.brass;
    }

    ctx.restore();

    // Outer bevel highlight (top-left light source)
    this.drawRoundedRect(ctx, 1, 1, BOARD_SIZE - 2, BOARD_SIZE - 2, r - 1);
    ctx.strokeStyle = 'rgba(244, 212, 162, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Inner brass trim inlay bordering the playing surface
    this.drawRoundedRect(ctx, PLAY_MIN - 3, PLAY_MIN - 3, PLAY_SIZE + 6, PLAY_SIZE + 6, 10);
    ctx.strokeStyle = 'rgba(201, 154, 69, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  private drawPlayingSurface(ctx: CanvasRenderingContext2D) {
    ctx.save();
    this.drawRoundedRect(ctx, PLAY_MIN, PLAY_MIN, PLAY_SIZE, PLAY_SIZE, 8);
    ctx.clip();

    // Base warm birch tone
    ctx.fillStyle = PALETTE.surfaceBase;
    ctx.fillRect(PLAY_MIN, PLAY_MIN, PLAY_SIZE, PLAY_SIZE);

    // Layer generated plywood grain image if loaded
    if (this.woodLoaded && this.woodImg) {
      ctx.globalAlpha = 0.82;
      ctx.drawImage(this.woodImg, PLAY_MIN, PLAY_MIN, PLAY_SIZE, PLAY_SIZE);
      ctx.globalAlpha = 1;
    } else {
      // Procedural subtle fallback birch grain
      ctx.strokeStyle = 'rgba(155, 114, 62, 0.08)';
      ctx.lineWidth = 1.2;
      for (let y = PLAY_MIN; y < PLAY_MAX; y += 9) {
        ctx.beginPath();
        ctx.moveTo(PLAY_MIN, y);
        ctx.bezierCurveTo(
          PLAY_MIN + PLAY_SIZE * 0.3,
          y + Math.sin(y * 0.05) * 4,
          PLAY_MIN + PLAY_SIZE * 0.7,
          y - Math.cos(y * 0.04) * 4,
          PLAY_MAX,
          y,
        );
        ctx.stroke();
      }
    }

    // Soft afternoon diagonal sunlight + warm edge patina
    const sunGrad = ctx.createRadialGradient(
      PLAY_MIN + PLAY_SIZE * 0.28,
      PLAY_MIN + PLAY_SIZE * 0.22,
      20,
      CENTER,
      CENTER,
      PLAY_SIZE * 0.78,
    );
    sunGrad.addColorStop(0, 'rgba(255, 250, 238, 0.32)');
    sunGrad.addColorStop(0.55, 'rgba(244, 224, 186, 0.04)');
    sunGrad.addColorStop(1, 'rgba(122, 82, 42, 0.22)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(PLAY_MIN, PLAY_MIN, PLAY_SIZE, PLAY_SIZE);

    // Subtle boric powder sheen near center
    const powderGrad = ctx.createRadialGradient(CENTER, CENTER, 10, CENTER, CENTER, 210);
    powderGrad.addColorStop(0, 'rgba(255, 255, 250, 0.14)');
    powderGrad.addColorStop(1, 'rgba(255, 255, 250, 0)');
    ctx.fillStyle = powderGrad;
    ctx.fillRect(PLAY_MIN, PLAY_MIN, PLAY_SIZE, PLAY_SIZE);

    ctx.restore();
  }

  private drawBoardMarkings(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Subtle outer hairline border around the playfield
    this.drawRoundedRect(ctx, PLAY_MIN + 14, PLAY_MIN + 14, PLAY_SIZE - 28, PLAY_SIZE - 28, 6);
    ctx.strokeStyle = 'rgba(30, 25, 22, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 1. Center compass rosette star (traditional Indian Carrom motif)
    this.drawCenterRosette(ctx);

    // 2. Four diagonal corner arrows
    this.drawDiagonalArrows(ctx);

    // 3. All four baselines (horizontal active player rails + vertical decorative rails)
    this.drawBaselines(ctx);

    ctx.restore();
  }

  private drawCenterRosette(ctx: CanvasRenderingContext2D) {
    // Outer thin & thick concentric circles
    ctx.strokeStyle = PALETTE.inkDark;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, CENTER_OUTER_RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.inkCrimson;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, CENTER_OUTER_RADIUS - 5.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(30, 25, 22, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, CENTER_OUTER_RADIUS - 11, 0, Math.PI * 2);
    ctx.stroke();

    // 8-point alternating lotus star rays
    const points = 8;
    const outerR = CENTER_OUTER_RADIUS - 12;
    const innerR = CENTER_INNER_RADIUS + 4;
    const midR = (outerR + innerR) * 0.48;

    for (let i = 0; i < points; i++) {
      const a = (i * Math.PI * 2) / points - Math.PI / 2;
      const spread = Math.PI / points;
      const isCrimson = i % 2 === 0;

      // Left half of petal
      ctx.beginPath();
      ctx.moveTo(CENTER + Math.cos(a) * outerR, CENTER + Math.sin(a) * outerR);
      ctx.lineTo(CENTER + Math.cos(a - spread * 0.55) * midR, CENTER + Math.sin(a - spread * 0.55) * midR);
      ctx.lineTo(CENTER + Math.cos(a) * innerR, CENTER + Math.sin(a) * innerR);
      ctx.closePath();
      ctx.fillStyle = isCrimson ? PALETTE.inkCrimson : PALETTE.inkDark;
      ctx.fill();

      // Right half of petal (subtle shaded tone)
      ctx.beginPath();
      ctx.moveTo(CENTER + Math.cos(a) * outerR, CENTER + Math.sin(a) * outerR);
      ctx.lineTo(CENTER + Math.cos(a + spread * 0.55) * midR, CENTER + Math.sin(a + spread * 0.55) * midR);
      ctx.lineTo(CENTER + Math.cos(a) * innerR, CENTER + Math.sin(a) * innerR);
      ctx.closePath();
      ctx.fillStyle = isCrimson ? '#8F231A' : '#3B342E';
      ctx.fill();
    }

    // Center red Queen seat circle
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, CENTER_INNER_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(184, 50, 39, 0.14)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.inkCrimson;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(CENTER, CENTER, CENTER_INNER_RADIUS - 4, 0, Math.PI * 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = PALETTE.inkDark;
    ctx.stroke();
  }

  private drawDiagonalArrows(ctx: CanvasRenderingContext2D) {
    const diagonals = [
      { sx: 1, sy: 1 }, // bottom-right
      { sx: -1, sy: 1 }, // bottom-left
      { sx: 1, sy: -1 }, // top-right
      { sx: -1, sy: -1 }, // top-left
    ];

    for (const { sx, sy } of diagonals) {
      const startDist = 96;
      const endDist = 290;
      const x1 = CENTER + sx * startDist * Math.SQRT1_2;
      const y1 = CENTER + sy * startDist * Math.SQRT1_2;
      const x2 = CENTER + sx * endDist * Math.SQRT1_2;
      const y2 = CENTER + sy * endDist * Math.SQRT1_2;

      // Main diagonal shaft
      ctx.strokeStyle = PALETTE.inkDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Spearhead pointing into pocket
      const angle = Math.atan2(y2 - y1, x2 - x1);
      ctx.fillStyle = PALETTE.inkDark;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - Math.cos(angle - 0.42) * 14, y2 - Math.sin(angle - 0.42) * 14);
      ctx.lineTo(x2 - Math.cos(angle) * 7, y2 - Math.sin(angle) * 7);
      ctx.lineTo(x2 - Math.cos(angle + 0.42) * 14, y2 - Math.sin(angle + 0.42) * 14);
      ctx.closePath();
      ctx.fill();

      // Decorative base crescent arc near inner end
      const arcRadius = 46;
      const arcCenterX = CENTER + sx * 128 * Math.SQRT1_2;
      const arcCenterY = CENTER + sy * 128 * Math.SQRT1_2;
      const baseAngle = angle + Math.PI;
      ctx.strokeStyle = PALETTE.inkDark;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(arcCenterX, arcCenterY, arcRadius, baseAngle - 0.72, baseAngle + 0.72);
      ctx.stroke();

      // Tiny arrow tips at crescent arc ends
      for (const side of [-1, 1]) {
        const ea = baseAngle + side * 0.72;
        const ax = arcCenterX + Math.cos(ea) * arcRadius;
        const ay = arcCenterY + Math.sin(ea) * arcRadius;
        const tang = ea + side * (Math.PI / 2);
        ctx.fillStyle = PALETTE.inkCrimson;
        ctx.beginPath();
        ctx.arc(ax, ay, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(ax + Math.cos(tang) * 5, ay + Math.sin(tang) * 5);
        ctx.lineTo(ax, ay);
        ctx.strokeStyle = PALETTE.inkDark;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  private drawBaselines(ctx: CanvasRenderingContext2D) {
    // Active horizontal baselines (bottom = P0 White, top = P1 Black)
    const drawHoriz = (y: number) => {
      // Subtle cream band inside baseline
      ctx.fillStyle = 'rgba(255, 248, 232, 0.25)';
      ctx.fillRect(
        BASELINE_MIN_X,
        y - BASELINE_HALF_GAP,
        BASELINE_MAX_X - BASELINE_MIN_X,
        BASELINE_HALF_GAP * 2,
      );

      // Double parallel lines
      ctx.strokeStyle = PALETTE.inkDark;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(BASELINE_MIN_X, y - BASELINE_HALF_GAP);
      ctx.lineTo(BASELINE_MAX_X, y - BASELINE_HALF_GAP);
      ctx.stroke();

      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(BASELINE_MIN_X, y + BASELINE_HALF_GAP);
      ctx.lineTo(BASELINE_MAX_X, y + BASELINE_HALF_GAP);
      ctx.stroke();

      // End moon circles (crimson filled inside dark ring)
      for (const cx of [BASELINE_MIN_X, BASELINE_MAX_X]) {
        ctx.beginPath();
        ctx.arc(cx, y, BASELINE_HALF_GAP, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.inkCrimson;
        ctx.fill();
        ctx.strokeStyle = PALETTE.inkDark;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Inner cream dot ring for authentic classic polish
        ctx.beginPath();
        ctx.arc(cx, y, BASELINE_HALF_GAP * 0.44, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(244, 224, 186, 0.28)';
        ctx.fill();
      }
    };

    // Draw side vertical baselines symmetrically (decorative visual authentic to 4-sided Carrom board)
    const drawVert = (x: number) => {
      ctx.strokeStyle = PALETTE.inkDark;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - BASELINE_HALF_GAP, BASELINE_MIN_X);
      ctx.lineTo(x - BASELINE_HALF_GAP, BASELINE_MAX_X);
      ctx.stroke();

      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + BASELINE_HALF_GAP, BASELINE_MIN_X);
      ctx.lineTo(x + BASELINE_HALF_GAP, BASELINE_MAX_X);
      ctx.stroke();

      for (const cy of [BASELINE_MIN_X, BASELINE_MAX_X]) {
        ctx.beginPath();
        ctx.arc(x, cy, BASELINE_HALF_GAP, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.inkCrimson;
        ctx.fill();
        ctx.strokeStyle = PALETTE.inkDark;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, cy, BASELINE_HALF_GAP * 0.44, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(244, 224, 186, 0.26)';
        ctx.fill();
      }
    };

    drawHoriz(getBaselineY(0));
    drawHoriz(getBaselineY(1));
    drawVert(PLAY_MIN + (getBaselineY(1) - PLAY_MIN));
    drawVert(PLAY_MAX - (getBaselineY(1) - PLAY_MIN));
  }

  private drawPockets(ctx: CanvasRenderingContext2D) {
    for (const p of POCKETS) {
      // Carved recessed wooden collar
      const collarGrad = ctx.createRadialGradient(
        p.x,
        p.y,
        POCKET_RADIUS - 3,
        p.x,
        p.y,
        POCKET_RADIUS + 7,
      );
      collarGrad.addColorStop(0, '#140C08');
      collarGrad.addColorStop(0.55, '#3E2216');
      collarGrad.addColorStop(1, 'rgba(130, 88, 42, 0)');
      ctx.fillStyle = collarGrad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, POCKET_RADIUS + 7, 0, Math.PI * 2);
      ctx.fill();

      // Deep hole void
      const holeGrad = ctx.createRadialGradient(
        p.x - 4,
        p.y - 4,
        2,
        p.x,
        p.y,
        POCKET_RADIUS,
      );
      holeGrad.addColorStop(0, '#1A130F');
      holeGrad.addColorStop(0.7, '#090605');
      holeGrad.addColorStop(1, '#040202');
      ctx.fillStyle = holeGrad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, POCKET_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      // Subtle dark woven net crosshatch inside pocket
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, POCKET_RADIUS - 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(201, 154, 69, 0.14)';
      ctx.lineWidth = 0.8;
      for (let d = -POCKET_RADIUS; d <= POCKET_RADIUS; d += 8) {
        ctx.beginPath();
        ctx.moveTo(p.x + d, p.y - POCKET_RADIUS);
        ctx.lineTo(p.x - d, p.y + POCKET_RADIUS);
        ctx.stroke();
      }
      ctx.restore();

      // Subtle rim ring
      ctx.strokeStyle = 'rgba(229, 189, 114, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, POCKET_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawInnerShadow(ctx: CanvasRenderingContext2D) {
    ctx.save();
    this.drawRoundedRect(ctx, PLAY_MIN, PLAY_MIN, PLAY_SIZE, PLAY_SIZE, 8);
    ctx.clip();

    // Inner ambient occlusion around the vertical wood walls
    const thickness = 16;
    const topGrad = ctx.createLinearGradient(0, PLAY_MIN, 0, PLAY_MIN + thickness);
    topGrad.addColorStop(0, 'rgba(22, 12, 7, 0.42)');
    topGrad.addColorStop(1, 'rgba(22, 12, 7, 0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(PLAY_MIN, PLAY_MIN, PLAY_SIZE, thickness);

    const leftGrad = ctx.createLinearGradient(PLAY_MIN, 0, PLAY_MIN + thickness, 0);
    leftGrad.addColorStop(0, 'rgba(22, 12, 7, 0.36)');
    leftGrad.addColorStop(1, 'rgba(22, 12, 7, 0)');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(PLAY_MIN, PLAY_MIN, thickness, PLAY_SIZE);

    const bottomGrad = ctx.createLinearGradient(0, PLAY_MAX, 0, PLAY_MAX - thickness * 0.7);
    bottomGrad.addColorStop(0, 'rgba(22, 12, 7, 0.24)');
    bottomGrad.addColorStop(1, 'rgba(22, 12, 7, 0)');
    ctx.fillStyle = bottomGrad;
    ctx.fillRect(PLAY_MIN, PLAY_MAX - thickness * 0.7, PLAY_SIZE, thickness * 0.7);

    const rightGrad = ctx.createLinearGradient(PLAY_MAX, 0, PLAY_MAX - thickness * 0.7, 0);
    rightGrad.addColorStop(0, 'rgba(22, 12, 7, 0.22)');
    rightGrad.addColorStop(1, 'rgba(22, 12, 7, 0)');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(PLAY_MAX - thickness * 0.7, PLAY_MIN, thickness * 0.7, PLAY_SIZE);

    ctx.restore();
  }

  render(ctx: CanvasRenderingContext2D, cssSize: number, dpr: number, state: RenderState) {
    if (!this.staticReady) this.buildStaticBoard();

    const scale = cssSize / BOARD_SIZE;

    ctx.save();
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE);

    // Apply micro screen shake on heavy breaks
    ctx.translate(state.shakeX, state.shakeY);

    // 1. Static heirloom board surface & rosewood frame
    ctx.drawImage(this.staticCanvas, 0, 0, BOARD_SIZE, BOARD_SIZE);

    // 2. Highlight active player's baseline subtly (supports all 4 sides!)
    if (!state.isTitleShowcase) {
      this.drawActiveBaselineHighlight(
        ctx,
        state.currentSeat,
        state.showStrikerControls,
        state.timeSec,
      );
      if (state.isFourPlayer) {
        this.drawFourPlayerFrameLabels(ctx, state.currentSeat, state.seatNames, state.seatControllers);
      }
    }

    // 3. Draw all active coins & striker (draw falling coins underneath active ones)
    const striker = state.pieces.find((p) => p.kind === 'striker');

    // Shadows pass first for clean layering
    for (const p of state.pieces) {
      if (p.pocketed || p.falling) continue;
      this.drawPieceShadow(ctx, p);
    }

    // Falling coins into pockets
    for (const p of state.pieces) {
      if (!p.falling || p.pocketed) continue;
      this.drawPiece(ctx, p);
    }

    // Aim guides rendered beneath striker highlight so they never cover the striker face
    if (striker && !striker.pocketed && state.showStrikerControls && state.isPulling && state.pullDistance >= MIN_PULL_DISTANCE) {
      this.drawAimOverlay(ctx, striker, state);
    }

    // Regular coins
    for (const p of state.pieces) {
      if (p.pocketed || p.falling || p.kind === 'striker') continue;
      this.drawPiece(ctx, p);
    }

    // Striker on top
    if (striker && !striker.pocketed && !striker.falling) {
      this.drawStrikerStatusRing(ctx, striker, state);
      this.drawPiece(ctx, striker);
    }

    // 4. Pooled boric-powder spark particles
    this.drawParticles(ctx, state.particles);

    // 5. Floating feedback text (+1, રાણી!, કવર!, ફાઉલ!)
    this.drawFloatingTexts(ctx, state.floatingTexts);

    // 6. Subtle drifting sunlight dust motes on Title Showcase
    if (state.isTitleShowcase) {
      this.drawShowcaseShimmer(ctx, state.timeSec);
    }

    ctx.restore();
  }

  private drawActiveBaselineHighlight(
    ctx: CanvasRenderingContext2D,
    seat: SeatId,
    interactive: boolean,
    timeSec: number,
  ) {
    const coord = getSeatBaselineCoord(seat);
    const pulse = 0.28 + Math.sin(timeSec * 3.2) * 0.1;
    const pad = BASELINE_HALF_GAP + 3;
    const span = BASELINE_MAX_X - BASELINE_MIN_X + pad * 2;

    ctx.save();
    ctx.strokeStyle = interactive
      ? `rgba(184, 50, 39, ${pulse + 0.16})`
      : 'rgba(201, 154, 69, 0.28)';
    ctx.lineWidth = interactive ? 3 : 2;
    if (isHorizontalSeat(seat)) {
      this.drawRoundedRect(ctx, BASELINE_MIN_X - pad, coord - pad, span, pad * 2, pad);
    } else {
      this.drawRoundedRect(ctx, coord - pad, BASELINE_MIN_X - pad, pad * 2, span, pad);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawFourPlayerFrameLabels(
    ctx: CanvasRenderingContext2D,
    activeSeat: SeatId,
    seatNames: [string, string, string, string],
    seatControllers: [SeatController, SeatController, SeatController, SeatController],
  ) {
    const seats: { id: SeatId; x: number; y: number; rot: number }[] = [
      { id: 0, x: CENTER, y: BOARD_SIZE - 21, rot: 0 },
      { id: 1, x: 21, y: CENTER, rot: -Math.PI / 2 },
      { id: 2, x: CENTER, y: 21, rot: 0 },
      { id: 3, x: BOARD_SIZE - 21, y: CENTER, rot: Math.PI / 2 },
    ];

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const s of seats) {
      const isActive = s.id === activeSeat;
      const isWhiteTeam = s.id === 0 || s.id === 2;
      const isBot = seatControllers[s.id] === 'ai';
      const rawName = (seatNames[s.id] || SEAT_NAMES_P4[s.id]).trim();
      const shortName = rawName.length > 12 ? `${rawName.slice(0, 11)}…` : rawName;
      const label = isBot ? `${shortName} · બોટ` : shortName;

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.font = `${isActive ? '700' : '500'} ${isActive ? '14.5' : '12.5'}px "Hind Vadodara", sans-serif`;

      const textWidth = ctx.measureText(label).width;
      const dotX = -textWidth / 2 - 11;

      ctx.beginPath();
      ctx.arc(dotX, 0, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = isWhiteTeam ? '#FAF0DC' : '#24211E';
      ctx.fill();
      ctx.strokeStyle = isActive ? '#F2CE82' : '#9F8052';
      ctx.lineWidth = isActive ? 1.8 : 1.1;
      ctx.stroke();

      ctx.fillStyle = isActive ? '#FFE7B3' : 'rgba(244, 233, 216, 0.56)';
      ctx.fillText(label, 5, 0.5);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawStrikerStatusRing(ctx: CanvasRenderingContext2D, striker: Piece, state: RenderState) {
    if (!state.showStrikerControls) return;

    ctx.save();
    if (state.strikerBlocked) {
      const pulse = 0.55 + Math.sin(state.timeSec * 12) * 0.25;
      ctx.strokeStyle = `rgba(217, 67, 54, ${pulse})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(striker.x, striker.y, striker.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    } else if (!state.isPulling) {
      // Gentle inviting halo signaling "drag me back to shoot"
      const pulse = 0.25 + Math.sin(state.timeSec * 4) * 0.14;
      ctx.strokeStyle = `rgba(184, 50, 39, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(striker.x, striker.y, striker.radius + 6 + Math.sin(state.timeSec * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawAimOverlay(ctx: CanvasRenderingContext2D, striker: Piece, state: RenderState) {
    const powerNorm = Math.max(0, Math.min(1, state.pullDistance / MAX_PULL_DISTANCE));
    const dx = state.pullDirX;
    const dy = state.pullDirY;

    // Color interpolates smoothly from warm brass gold -> fiery crimson at max power
    const ringColor =
      powerNorm > 0.78
        ? 'rgba(184, 50, 39, 0.88)'
        : powerNorm > 0.45
          ? 'rgba(198, 118, 36, 0.82)'
          : 'rgba(145, 108, 42, 0.78)';

    ctx.save();

    // 1. Slingshot pullback band behind striker
    const pullEndX = striker.x - dx * Math.min(state.pullDistance, MAX_PULL_DISTANCE);
    const pullEndY = striker.y - dy * Math.min(state.pullDistance, MAX_PULL_DISTANCE);

    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2.6 + powerNorm * 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(striker.x, striker.y);
    ctx.lineTo(pullEndX, pullEndY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small brass pull knob
    ctx.fillStyle = ringColor;
    ctx.beginPath();
    ctx.arc(pullEndX, pullEndY, 5.5 + powerNorm * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFF8EB';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 2. Calibrated power gauge arc around striker
    const startA = Math.atan2(-dy, -dx) - Math.PI * 0.42;
    const sweep = Math.PI * 0.84 * powerNorm;
    ctx.strokeStyle = 'rgba(30, 25, 22, 0.16)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(striker.x, striker.y, striker.radius + 11, startA, startA + Math.PI * 0.84);
    ctx.stroke();

    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(striker.x, striker.y, striker.radius + 11, startA, startA + sweep);
    ctx.stroke();

    // 3. Raycasted forward aim guide + ghost-ball impact preview
    if (state.aimGuide) {
      const pred = predictShotPath(
        state.pieces,
        striker.x,
        striker.y,
        dx,
        dy,
        striker.radius,
        460,
      );

      ctx.strokeStyle = 'rgba(30, 25, 22, 0.56)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(striker.x + dx * (striker.radius + 4), striker.y + dy * (striker.radius + 4));
      ctx.lineTo(pred.hitPointX, pred.hitPointY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ghost striker ring at contact point
      ctx.strokeStyle = pred.hitPiece ? 'rgba(184, 50, 39, 0.72)' : 'rgba(30, 25, 22, 0.35)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(pred.hitPointX, pred.hitPointY, striker.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Target coin predicted deflection line
      if (pred.hitPiece) {
        const len = 76 + powerNorm * 70;
        ctx.strokeStyle = 'rgba(184, 50, 39, 0.78)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(pred.hitPiece.x, pred.hitPiece.y);
        ctx.lineTo(pred.hitPiece.x + pred.targetDirX * len, pred.hitPiece.y + pred.targetDirY * len);
        ctx.stroke();

        // Small arrowhead tip
        const ax = pred.hitPiece.x + pred.targetDirX * len;
        const ay = pred.hitPiece.y + pred.targetDirY * len;
        const ta = Math.atan2(pred.targetDirY, pred.targetDirX);
        ctx.fillStyle = 'rgba(184, 50, 39, 0.85)';
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax - Math.cos(ta - 0.5) * 9, ay - Math.sin(ta - 0.5) * 9);
        ctx.lineTo(ax - Math.cos(ta + 0.5) * 9, ay - Math.sin(ta + 0.5) * 9);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Minimal short sightline even when aim guide is turned off
      const shortLen = 78 + powerNorm * 36;
      ctx.strokeStyle = 'rgba(30, 25, 22, 0.42)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(striker.x + dx * (striker.radius + 4), striker.y + dy * (striker.radius + 4));
      ctx.lineTo(striker.x + dx * shortLen, striker.y + dy * shortLen);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  private drawPieceShadow(ctx: CanvasRenderingContext2D, p: Piece) {
    const speed = Math.hypot(p.vx, p.vy);
    const lift = Math.min(2.5, speed * 0.0022);
    ctx.save();
    ctx.fillStyle = 'rgba(20, 12, 7, 0.34)';
    ctx.beginPath();
    ctx.arc(p.x + 2.8 + lift, p.y + 3.6 + lift, p.radius * 0.99, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPiece(ctx: CanvasRenderingContext2D, p: Piece) {
    const scale = p.falling ? Math.max(0.2, 1 - p.fallProgress * 0.72) : 1;
    const sprite = this.spriteCache[p.kind];

    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);
    ctx.rotate(p.rotation);

    if (sprite) {
      const drawHalf = p.radius + 3;
      ctx.drawImage(sprite, -drawHalf, -drawHalf, drawHalf * 2, drawHalf * 2);
    } else {
      this.paintPieceVector(ctx, p.kind, p.radius);
    }

    ctx.restore();
  }

  private paintPieceVector(ctx: CanvasRenderingContext2D, kind: CoinKind, r: number) {
    if (kind === 'white') {
      const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r);
      grad.addColorStop(0, PALETTE.coinWhiteTop);
      grad.addColorStop(0.7, PALETTE.coinWhiteMid);
      grad.addColorStop(1, PALETTE.coinWhiteRim);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(130, 96, 52, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(130, 96, 52, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#9F8052';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'black') {
      const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.08, 0, 0, r);
      grad.addColorStop(0, '#5A534C');
      grad.addColorStop(0.55, PALETTE.coinBlackMid);
      grad.addColorStop(1, PALETTE.coinBlackRim);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(229, 204, 165, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(229, 204, 165, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#0B0908';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'queen') {
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      grad.addColorStop(0, '#EF675A');
      grad.addColorStop(0.55, PALETTE.queenMid);
      grad.addColorStop(1, PALETTE.queenRim);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#F2CE82';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#F5D690';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52);
        ctx.lineTo(Math.cos(a + 0.32) * r * 0.2, Math.sin(a + 0.32) * r * 0.2);
        ctx.lineTo(Math.cos(a - 0.32) * r * 0.2, Math.sin(a - 0.32) * r * 0.2);
        ctx.closePath();
        ctx.fill();
      }

      ctx.strokeStyle = '#56110C';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.1, 0, 0, r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.55, PALETTE.strikerMid);
      grad.addColorStop(1, PALETTE.strikerRim);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = PALETTE.inkCrimson;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = PALETTE.brass;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = PALETTE.inkCrimson;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r * 0.34 : r * 0.14;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#8F7147';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
    for (const pt of particles) {
      const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.6 + 0.5 * alpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]) {
    for (const ft of texts) {
      const progress = ft.life / ft.maxLife;
      const alpha = progress < 0.7 ? 1 : Math.max(0, (1 - progress) / 0.3);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(24 * ft.scale)}px "Hind Vadodara", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(20, 14, 10, 0.88)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  private drawShowcaseShimmer(ctx: CanvasRenderingContext2D, timeSec: number) {
    // Gentle diagonal afternoon light drift across the board
    ctx.save();
    this.drawRoundedRect(ctx, PLAY_MIN, PLAY_MIN, PLAY_SIZE, PLAY_SIZE, 8);
    ctx.clip();

    const offset = Math.sin(timeSec * 0.45) * 90;
    const grad = ctx.createLinearGradient(
      PLAY_MIN + offset,
      PLAY_MIN,
      PLAY_MAX + offset,
      PLAY_MAX,
    );
    grad.addColorStop(0, 'rgba(255, 246, 224, 0)');
    grad.addColorStop(0.45, 'rgba(255, 246, 224, 0.09)');
    grad.addColorStop(0.55, 'rgba(255, 246, 224, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(PLAY_MIN, PLAY_MIN, PLAY_SIZE, PLAY_SIZE);
    ctx.restore();
  }
}
