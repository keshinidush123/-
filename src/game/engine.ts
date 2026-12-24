import { computeAIShot } from './ai.ts';
import type { AIShotPlan } from './ai.ts';
import { carromAudio } from './audio.ts';
import {
  BASELINE_MAX_X,
  BASELINE_MIN_X,
  BOARD_SIZE,
  CENTER,
  COIN_RADIUS,
  FIXED_MAX_DT,
  MAX_PULL_DISTANCE,
  MAX_SHOT_SPEED,
  MIN_PULL_DISTANCE,
  PLAYER_NAMES_AI,
  PLAYER_NAMES_PVP,
  SEAT_NAMES_P4,
  SEAT_SIDE_LABELS,
  STRIKER_RADIUS,
  createInitialPieces,
  getSeatBaselineCoord,
  getSeatStrikerPos,
  getTeamForSeat,
  isHorizontalSeat,
  makePiece,
} from './constants.ts';
import { findNearestFreeSpot, isStrikerOverlapping, stepPhysics } from './physics.ts';
import { CarromRenderer } from './renderer.ts';
import { cloneTeamConfig, loadSettings, loadStats, saveSettings, saveStats } from './storage.ts';
import type {
  Difficulty,
  FloatingText,
  GameMode,
  GameScreen,
  GameSettings,
  GameStats,
  HudSnapshot,
  Particle,
  Piece,
  PlayerId,
  RoundSummary,
  SeatId,
  ShotResult,
  TeamConfig,
  TurnPhase,
} from './types.ts';

export class CarromEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: CarromRenderer;
  private onHudChange: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private timeSec = 0;
  private cssSize = BOARD_SIZE;
  private dpr = 1;
  private resizeObserver: ResizeObserver | null = null;

  private settings: GameSettings;
  private stats: GameStats;

  // Game state
  private screen: GameScreen = 'TITLE_MENU';
  private round = 1;
  private startingSeat: SeatId = 0;
  private currentSeat: SeatId = 0;
  private currentPlayer: PlayerId = 0; // Active team: 0 = White, 1 = Black
  private turnPhase: TurnPhase = 'PLACE_AIM';

  private pieces: Piece[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private queenState: 'board' | 'pending_0' | 'pending_1' | 'covered_0' | 'covered_1' = 'board';
  private scores: [number, number] = [0, 0];
  private fouls: [number, number] = [0, 0];
  private penaltyDue: [number, number] = [0, 0];
  private message = '';
  private roundSummary: RoundSummary | null = null;
  private matchWinner: PlayerId | 'draw' | null = null;

  private currentShotResult: ShotResult = {
    pocketedWhite: 0,
    pocketedBlack: 0,
    pocketedQueen: false,
    pocketedStriker: false,
  };

  // Screen shake
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;

  // Pointer drag state (pull back slingshot OR slide striker directly)
  private activePointerId: number | null = null;
  private dragMode: 'none' | 'pull' | 'slide' = 'none';
  private isPulling = false;
  private pullDirX = 0;
  private pullDirY = -1;
  private pullDistance = 0;
  private strikerBlocked = false;

  // AI choreography state
  private aiTimer = 0;
  private aiPlan: AIShotPlan | null = null;
  private aiStartAxis = CENTER;
  private settleTimer = 0;

  // Keyboard held movement
  private heldKeys = new Set<string>();
  private lastHudPush = 0;
  private idCounter = 100;

  constructor(canvas: HTMLCanvasElement, onHudChange: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = ctx;
    this.renderer = new CarromRenderer();
    this.onHudChange = onHudChange;

    this.settings = loadSettings();
    this.stats = loadStats();
    carromAudio.setMuted(this.settings.soundMuted);

    // Initialize showcase board for Title Screen
    this.pieces = createInitialPieces(0);
    this.bindEvents();
    this.resize();
    this.pushHud(true);
    this.startLoop();
  }

  private getTeamName(team: PlayerId): string {
    if (this.settings.mode === 'p4') return this.settings.teamConfig.teamNames[team];
    return this.settings.mode === 'ai' ? PLAYER_NAMES_AI[team] : PLAYER_NAMES_PVP[team];
  }

  private getShooterName(seat: SeatId): string {
    if (this.settings.mode === 'p4') {
      return this.settings.teamConfig.playerNames[seat] || SEAT_NAMES_P4[seat];
    }
    const team = getTeamForSeat(seat);
    return this.settings.mode === 'ai' ? PLAYER_NAMES_AI[team] : PLAYER_NAMES_PVP[team];
  }

  private isAITurn(seat: SeatId): boolean {
    if (this.settings.mode === 'ai') return getTeamForSeat(seat) === 1;
    if (this.settings.mode === 'p4') return this.settings.teamConfig.seatControllers[seat] === 'ai';
    return false;
  }

  private getDefaultShotDir(seat: SeatId): { x: number; y: number } {
    if (seat === 0) return { x: 0, y: -1 };
    if (seat === 1) return { x: 1, y: 0 };
    if (seat === 2) return { x: 0, y: 1 };
    return { x: -1, y: 0 };
  }

  private getNextSeat(seat: SeatId): SeatId {
    if (this.settings.mode === 'p4') {
      return ((seat + 1) % 4) as SeatId;
    }
    return seat === 0 ? 2 : 0;
  }

  private getStriker(): Piece | undefined {
    return this.pieces.find((p) => p.kind === 'striker');
  }

  private countCoins(kind: 'white' | 'black'): number {
    let c = 0;
    for (const p of this.pieces) {
      if (p.kind === kind && !p.pocketed && !p.falling) c++;
    }
    return c;
  }

  private bindEvents() {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas);
    }
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private handleVisibilityChange = () => {
    if (!document.hidden) {
      this.lastTimestamp = performance.now();
    } else {
      this.heldKeys.clear();
      this.cancelPull();
    }
  };

  resize = () => {
    const rect = this.canvas.getBoundingClientRect();
    const size = Math.max(200, Math.min(rect.width || BOARD_SIZE, rect.height || BOARD_SIZE));
    this.cssSize = size;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(size * this.dpr);
    this.canvas.height = Math.round(size * this.dpr);
  };

  // --- Public controls called from React UI ---

  updateSettings(patch: Partial<GameSettings>) {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
    carromAudio.setMuted(this.settings.soundMuted);
    this.pushHud(true);
  }

  setMode(mode: GameMode) {
    this.updateSettings({ mode });
  }

  setDifficulty(difficulty: Difficulty) {
    this.updateSettings({ difficulty });
  }

  setTotalRounds(totalRounds: 1 | 3 | 5) {
    this.updateSettings({ totalRounds });
  }

  setTeamConfig(teamConfig: TeamConfig) {
    this.updateSettings({ teamConfig: cloneTeamConfig(teamConfig) });
  }

  toggleMute() {
    this.updateSettings({ soundMuted: !this.settings.soundMuted });
  }

  toggleAimGuide() {
    this.updateSettings({ aimGuide: !this.settings.aimGuide });
  }

  startNewMatch() {
    carromAudio.unlock();
    this.round = 1;
    this.scores = [0, 0];
    this.fouls = [0, 0];
    this.penaltyDue = [0, 0];
    this.startingSeat = 0;
    this.currentSeat = 0;
    this.matchWinner = null;
    this.roundSummary = null;
    this.stats.matchesPlayed += 1;
    saveStats(this.stats);
    this.setupRound();
    this.screen = 'PLAYING';
    this.pushHud(true);
  }

  startNextRound() {
    carromAudio.unlock();
    this.round += 1;
    this.startingSeat = this.getNextSeat(this.startingSeat);
    this.roundSummary = null;
    this.setupRound();
    this.screen = 'PLAYING';
    this.pushHud(true);
  }

  restartCurrentBoard() {
    carromAudio.unlock();
    this.setupRound();
    this.screen = 'PLAYING';
    this.pushHud(true);
  }

  togglePause() {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      this.cancelPull();
      this.heldKeys.clear();
      this.pushHud(true);
    } else if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.pushHud(true);
    }
  }

  goToTitle() {
    this.screen = 'TITLE_MENU';
    this.cancelPull();
    this.heldKeys.clear();
    this.particles = [];
    this.floatingTexts = [];
    this.pieces = createInitialPieces(0);
    this.roundSummary = null;
    this.matchWinner = null;
    this.pushHud(true);
  }

  setStrikerNormalizedX(norm: number) {
    if (this.screen !== 'PLAYING' || !this.isHumanTurn()) return;
    const striker = this.getStriker();
    if (!striker || striker.pocketed) return;
    const clamped = Math.max(0, Math.min(1, norm));
    const axis = BASELINE_MIN_X + clamped * (BASELINE_MAX_X - BASELINE_MIN_X);
    const pos = getSeatStrikerPos(this.currentSeat, axis);
    striker.x = pos.x;
    striker.y = pos.y;
    this.updateStrikerBlocked();
    this.pushHud(true);
  }

  private isHumanTurn(): boolean {
    if (this.turnPhase !== 'PLACE_AIM') return false;
    return !this.isAITurn(this.currentSeat);
  }

  private setupRound() {
    this.currentSeat = this.startingSeat;
    this.currentPlayer = getTeamForSeat(this.currentSeat);
    this.pieces = createInitialPieces(this.currentPlayer);
    this.particles = [];
    this.floatingTexts = [];
    this.queenState = 'board';
    this.penaltyDue = [0, 0];
    this.cancelPull();
    this.resetShotResult();
    const sideHint =
      this.settings.mode === 'p4' ? ` (${SEAT_SIDE_LABELS[this.currentSeat]})` : '';
    this.beginTurn(
      this.currentSeat,
      `${this.getShooterName(this.currentSeat)}${sideHint}નો વારો — બ્રેક કરો!`,
    );
  }

  private beginTurn(seat: SeatId, customMsg?: string) {
    this.currentSeat = seat;
    const team = getTeamForSeat(seat);
    this.currentPlayer = team;
    this.resetShotResult();
    this.cancelPull();

    const startPos = getSeatStrikerPos(seat, CENTER);

    // Ensure striker exists and sits cleanly on seat's baseline
    let striker = this.getStriker();
    if (!striker) {
      striker = makePiece('striker', 'striker', startPos.x, startPos.y);
      this.pieces.push(striker);
    } else {
      striker.pocketed = false;
      striker.falling = false;
      striker.fallProgress = 0;
      striker.alpha = 1;
      striker.vx = 0;
      striker.vy = 0;
      striker.angularVelocity = 0;
      striker.x = startPos.x;
      striker.y = startPos.y;
    }

    // Auto-nudge striker along baseline if center spot is blocked
    if (isStrikerOverlapping(this.pieces, striker.x, striker.y, striker.radius)) {
      const freePos = this.findNearestFreeBaselinePos(seat);
      striker.x = freePos.x;
      striker.y = freePos.y;
    }

    this.updateStrikerBlocked();
    const sideHint = this.settings.mode === 'p4' ? ` (${SEAT_SIDE_LABELS[seat]})` : '';
    this.message = customMsg ?? `${this.getShooterName(seat)}${sideHint}નો વારો`;

    if (this.isAITurn(seat)) {
      this.turnPhase = 'AI_THINKING';
      this.aiTimer = 0.55;
      this.aiPlan = null;
    } else {
      this.turnPhase = 'PLACE_AIM';
    }
    this.pushHud(true);
  }

  private findNearestFreeBaselinePos(seat: SeatId): { x: number; y: number } {
    for (let offset = 0; offset <= (BASELINE_MAX_X - BASELINE_MIN_X) / 2; offset += 8) {
      for (const dir of [1, -1]) {
        const axis = CENTER + dir * offset;
        if (axis < BASELINE_MIN_X || axis > BASELINE_MAX_X) continue;
        const pos = getSeatStrikerPos(seat, axis);
        if (!isStrikerOverlapping(this.pieces, pos.x, pos.y, STRIKER_RADIUS)) {
          return pos;
        }
      }
    }
    return getSeatStrikerPos(seat, CENTER);
  }

  private updateStrikerBlocked() {
    const striker = this.getStriker();
    if (!striker || striker.pocketed) {
      this.strikerBlocked = false;
      return;
    }
    this.strikerBlocked = isStrikerOverlapping(this.pieces, striker.x, striker.y, striker.radius);
  }

  private resetShotResult() {
    this.currentShotResult = {
      pocketedWhite: 0,
      pocketedBlack: 0,
      pocketedQueen: false,
      pocketedStriker: false,
    };
  }

  private cancelPull() {
    this.dragMode = 'none';
    this.activePointerId = null;
    this.isPulling = false;
    this.pullDistance = 0;
  }

  private clientToBoard(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const scale = BOARD_SIZE / rect.width;
    return {
      x: (clientX - rect.left) * scale,
      y: (clientY - rect.top) * scale,
    };
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (this.screen !== 'PLAYING' || !this.isHumanTurn()) return;
    carromAudio.unlock();

    const striker = this.getStriker();
    if (!striker || striker.pocketed) return;

    const pt = this.clientToBoard(e.clientX, e.clientY);
    const distToStriker = Math.hypot(pt.x - striker.x, pt.y - striker.y);
    const seat = this.currentSeat;
    const isHoriz = isHorizontalSeat(seat);
    const baseCoord = getSeatBaselineCoord(seat);

    // Grab near the striker -> slingshot pull-to-aim & shoot
    if (distToStriker <= striker.radius * 2.25) {
      if (this.strikerBlocked) {
        // If blocked, let user drag it along the baseline to clear the overlap
        this.dragMode = 'slide';
        this.activePointerId = e.pointerId;
        this.message = 'અહીં કૂકરી છે — સ્ટ્રાઈકરને બાજુ પર ખસેડો';
        this.pushHud(true);
        return;
      }
      this.dragMode = 'pull';
      this.activePointerId = e.pointerId;
      this.isPulling = true;
      this.pullDistance = 0;
      const defaultDir = this.getDefaultShotDir(seat);
      this.pullDirX = defaultDir.x;
      this.pullDirY = defaultDir.y;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unsupported
      }
      return;
    }

    // Touch/click anywhere along the active baseline -> slide striker directly there
    const onBaseline = isHoriz
      ? Math.abs(pt.y - baseCoord) <= 44 && pt.x >= BASELINE_MIN_X - 24 && pt.x <= BASELINE_MAX_X + 24
      : Math.abs(pt.x - baseCoord) <= 44 && pt.y >= BASELINE_MIN_X - 24 && pt.y <= BASELINE_MAX_X + 24;

    if (onBaseline) {
      this.dragMode = 'slide';
      this.activePointerId = e.pointerId;
      const pos = getSeatStrikerPos(seat, isHoriz ? pt.x : pt.y);
      striker.x = pos.x;
      striker.y = pos.y;
      this.updateStrikerBlocked();
      this.pushHud(true);
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.activePointerId !== e.pointerId || this.screen !== 'PLAYING') return;
    const striker = this.getStriker();
    if (!striker || striker.pocketed) return;

    const pt = this.clientToBoard(e.clientX, e.clientY);

    if (this.dragMode === 'slide') {
      const seat = this.currentSeat;
      const pos = getSeatStrikerPos(seat, isHorizontalSeat(seat) ? pt.x : pt.y);
      striker.x = pos.x;
      striker.y = pos.y;
      this.updateStrikerBlocked();
      this.pushHud(false);
      return;
    }

    if (this.dragMode === 'pull') {
      const dx = striker.x - pt.x; // Opposite of pull vector = shot direction
      const dy = striker.y - pt.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) {
        this.pullDirX = dx / dist;
        this.pullDirY = dy / dist;
      }
      this.pullDistance = Math.min(MAX_PULL_DISTANCE, dist);
      this.pushHud(false);
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.activePointerId !== e.pointerId) return;

    if (this.dragMode === 'pull') {
      const dist = this.pullDistance;
      const dirX = this.pullDirX;
      const dirY = this.pullDirY;
      this.cancelPull();

      if (dist >= MIN_PULL_DISTANCE && !this.strikerBlocked) {
        const power = Math.max(0.14, Math.min(1, (dist - MIN_PULL_DISTANCE) / (MAX_PULL_DISTANCE - MIN_PULL_DISTANCE)));
        this.launchStriker(dirX, dirY, power);
      } else {
        this.pushHud(true);
      }
      return;
    }

    this.cancelPull();
    this.pushHud(true);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }

    const key = e.key.toLowerCase();

    if (key === 'm') {
      this.toggleMute();
      return;
    }

    if (key === 'escape') {
      if (this.screen === 'PLAYING' || this.screen === 'PAUSED') {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }

    if (key === 'r' && (this.screen === 'PLAYING' || this.screen === 'PAUSED')) {
      e.preventDefault();
      this.restartCurrentBoard();
      return;
    }

    if (this.screen === 'TITLE_MENU' && (key === 'enter' || key === ' ')) {
      e.preventDefault();
      this.startNewMatch();
      return;
    }

    if (this.screen === 'ROUND_SUMMARY' && (key === 'enter' || key === ' ')) {
      e.preventDefault();
      this.startNextRound();
      return;
    }

    if (this.screen === 'GAME_OVER' && (key === 'enter' || key === ' ')) {
      e.preventDefault();
      this.startNewMatch();
      return;
    }

    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's'].includes(key)) {
      this.heldKeys.add(key);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.key.toLowerCase());
  };

  private handleBlur = () => {
    this.heldKeys.clear();
    this.cancelPull();
  };

  private launchStriker(dirX: number, dirY: number, power: number) {
    const striker = this.getStriker();
    if (!striker || striker.pocketed) return;

    const len = Math.hypot(dirX, dirY) || 1;
    const speed = (0.28 + 0.72 * power) * MAX_SHOT_SPEED;
    striker.vx = (dirX / len) * speed;
    striker.vy = (dirY / len) * speed;
    striker.angularVelocity = (Math.random() - 0.5) * 4 * power;

    this.resetShotResult();
    this.turnPhase = 'SHOT_RUNNING';
    this.isPulling = false;
    this.pullDistance = 0;
    this.message = '';

    carromAudio.playFlick(power);
    this.spawnDustBurst(striker.x, striker.y, 6 + Math.round(power * 8), '#FFF5E0', 110);
    if (power > 0.72) {
      this.shakeMag = Math.max(this.shakeMag, power * 3.5);
    }
    this.pushHud(true);
  }

  private spawnDustBurst(x: number, y: number, count: number, color: string, speedMax: number) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 160) this.particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * speedMax;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 1.5 + Math.random() * 2.8,
        life: 0,
        maxLife: 0.24 + Math.random() * 0.26,
        color,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale: number = 1) {
    this.floatingTexts.push({
      x: Math.max(105, Math.min(BOARD_SIZE - 105, x)),
      y: Math.max(90, Math.min(BOARD_SIZE - 90, y)),
      vy: -44,
      text,
      color,
      life: 0,
      maxLife: 1.25,
      scale,
    });
  }

  private returnCoinToCenter(kind: 'white' | 'black' | 'queen'): boolean {
    const existingPocketed = this.pieces.find((p) => p.kind === kind && p.pocketed);
    const spot = findNearestFreeSpot(this.pieces, COIN_RADIUS);

    if (existingPocketed) {
      existingPocketed.pocketed = false;
      existingPocketed.falling = false;
      existingPocketed.fallProgress = 0;
      existingPocketed.alpha = 1;
      existingPocketed.x = spot.x;
      existingPocketed.y = spot.y;
      existingPocketed.vx = 0;
      existingPocketed.vy = 0;
      existingPocketed.angularVelocity = 0;
    } else {
      const piece = makePiece(`${kind}_ret_${this.idCounter++}`, kind, spot.x, spot.y);
      this.pieces.push(piece);
    }
    this.spawnDustBurst(spot.x, spot.y, 12, kind === 'queen' ? '#F2CE82' : '#FFF3DB', 95);
    return true;
  }

  private resolveTurnAfterShot() {
    const p = this.currentPlayer;
    const seat = this.currentSeat;
    const shooterName = this.getShooterName(seat);
    const ownKind = p === 0 ? 'white' : 'black';
    const ownPocketed = p === 0 ? this.currentShotResult.pocketedWhite : this.currentShotResult.pocketedBlack;
    const oppPocketed = p === 0 ? this.currentShotResult.pocketedBlack : this.currentShotResult.pocketedWhite;
    const queenPocketed = this.currentShotResult.pocketedQueen;
    const strikerPocketed = this.currentShotResult.pocketedStriker;

    let keepTurn = false;
    let nextMessage = '';

    // 1. Handle Foul (striker pocketed)
    if (strikerPocketed) {
      carromAudio.playFoul();
      this.fouls[p] += 1;
      const fx = seat === 1 ? 230 : seat === 3 ? BOARD_SIZE - 230 : CENTER;
      const fy = seat === 0 ? 485 : seat === 2 ? 255 : CENTER;
      this.spawnFloatingText(fx, fy, 'ફાઉલ!', '#FF7A6B', 1.15);

      // Return Queen if pocketed or pending cover
      if (queenPocketed || this.queenState === `pending_${p}`) {
        this.returnCoinToCenter('queen');
        this.queenState = 'board';
      }

      // Return 1 of team's previously pocketed coins (or record due penalty)
      const totalPocketedOwn = this.pieces.filter((pc) => pc.kind === ownKind && pc.pocketed).length;
      if (totalPocketedOwn > 0) {
        this.returnCoinToCenter(ownKind);
        nextMessage = `${shooterName}નો ફાઉલ — ૧ કૂકરી બોર્ડ પર પાછી`;
      } else {
        this.penaltyDue[p] += 1;
        nextMessage = `${shooterName}નો ફાઉલ — ૧ દંડ બાકી`;
      }

      keepTurn = false;
    } else {
      // 2. No foul — resolve due penalties first if player pocketed own coin
      let netOwnPocketed = ownPocketed;
      if (this.penaltyDue[p] > 0 && netOwnPocketed > 0) {
        const pay = Math.min(netOwnPocketed, this.penaltyDue[p]);
        for (let i = 0; i < pay; i++) {
          this.returnCoinToCenter(ownKind);
        }
        this.penaltyDue[p] -= pay;
        netOwnPocketed -= pay;
      }

      // 3. Resolve Queen status
      if (this.queenState === `pending_${p}`) {
        if (ownPocketed > 0) {
          this.queenState = `covered_${p}`;
          carromAudio.playQueenCovered();
          this.spawnFloatingText(CENTER, CENTER - 30, 'રાણી કવર! +૩', '#F2CE82', 1.25);
          if (p === 0) {
            this.stats.queensCovered += 1;
            saveStats(this.stats);
          }
          keepTurn = true;
          nextMessage = `${shooterName}એ રાણી કવર કરી!`;
        } else {
          this.returnCoinToCenter('queen');
          this.queenState = 'board';
          this.spawnFloatingText(CENTER, CENTER - 24, 'રાણી પાછી!', '#FFD6A5', 1.05);
          nextMessage = 'કવર ન થઈ — રાણી વચ્ચે પાછી મૂકાઈ';
        }
      } else if (queenPocketed) {
        if (ownPocketed > 0) {
          // Queen AND own coin pocketed on same shot = instant cover!
          this.queenState = `covered_${p}`;
          carromAudio.playQueenCovered();
          this.spawnFloatingText(CENTER, CENTER - 30, 'રાણી કવર! +૩', '#F2CE82', 1.25);
          if (p === 0) {
            this.stats.queensCovered += 1;
            saveStats(this.stats);
          }
          keepTurn = true;
          nextMessage = `${shooterName}એ રાણી કવર કરી!`;
        } else {
          this.queenState = `pending_${p}`;
          this.spawnFloatingText(CENTER, CENTER - 30, 'રાણી! હવે કવર કરો', '#F2CE82', 1.15);
          keepTurn = true;
          nextMessage = `${shooterName} — રાણી કવર કરવા પોતાની કૂકરી નાખો`;
        }
      } else if (netOwnPocketed > 0 || ownPocketed > 0) {
        keepTurn = true;
        nextMessage = `શાબાશ! ${shooterName}ને ફરી વારો`;
      } else if (oppPocketed > 0) {
        nextMessage = `${shooterName}એ સામેની કૂકરી નાખી`;
      }
    }

    // 4. Check if round ended (either side reached 0 active coins)
    const whiteLeft = this.countCoins('white');
    const blackLeft = this.countCoins('black');

    if (whiteLeft === 0 || blackLeft === 0) {
      if (this.queenState === 'pending_0' || this.queenState === 'pending_1') {
        this.queenState = 'board';
      }
      const winner: PlayerId = whiteLeft === 0 ? 0 : 1;
      const oppLeft = winner === 0 ? blackLeft : whiteLeft;
      const queenOwner: PlayerId | null =
        this.queenState === 'covered_0' ? 0 : this.queenState === 'covered_1' ? 1 : null;
      const queenBonus = queenOwner === winner;
      const pointsAwarded = Math.max(1, oppLeft) + (queenBonus ? 3 : 0);

      this.scores[winner] += pointsAwarded;
      carromAudio.playVictory();

      this.roundSummary = {
        round: this.round,
        winner,
        winnerName: this.getTeamName(winner),
        pointsAwarded,
        opponentCoinsLeft: oppLeft,
        queenBonus,
        queenOwner,
        reason: 'cleared',
      };

      if (this.round >= this.settings.totalRounds) {
        this.matchWinner =
          this.scores[0] > this.scores[1]
            ? 0
            : this.scores[1] > this.scores[0]
              ? 1
              : 'draw';
        if (this.scores[0] > this.stats.bestScore) {
          this.stats.bestScore = this.scores[0];
        }
        if (this.matchWinner === 0) {
          this.stats.wins += 1;
        }
        saveStats(this.stats);
        this.screen = 'GAME_OVER';
      } else {
        this.screen = 'ROUND_SUMMARY';
      }
      this.pushHud(true);
      return;
    }

    const nextSeat: SeatId = keepTurn ? seat : this.getNextSeat(seat);
    this.beginTurn(nextSeat, nextMessage || undefined);
  }

  private updateAI(dt: number) {
    const striker = this.getStriker();
    if (!striker || striker.pocketed) return;
    const seat = this.currentSeat;
    const team = this.currentPlayer;

    if (this.turnPhase === 'AI_THINKING') {
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) {
        this.aiPlan = computeAIShot(
          this.pieces,
          seat,
          this.settings.difficulty,
          this.queenState === 'board',
          this.queenState === `pending_${team}`,
        );
        this.aiStartAxis = isHorizontalSeat(seat) ? striker.x : striker.y;
        this.aiTimer = 0.45;
        this.turnPhase = 'AI_SLIDING';
        this.message = `${this.getShooterName(seat)} નિશાન લઈ રહ્યું છે…`;
        this.pushHud(true);
      }
      return;
    }

    if (this.turnPhase === 'AI_SLIDING' && this.aiPlan) {
      this.aiTimer -= dt;
      const t = 1 - Math.max(0, this.aiTimer / 0.45);
      // Smooth ease-out slide along horizontal OR vertical baseline
      const ease = 1 - Math.pow(1 - t, 3);
      const axis = this.aiStartAxis + (this.aiPlan.strikerAxis - this.aiStartAxis) * ease;
      const pos = getSeatStrikerPos(seat, axis);
      striker.x = pos.x;
      striker.y = pos.y;
      if (this.aiTimer <= 0) {
        this.turnPhase = 'AI_AIMING';
        this.aiTimer = 0.36;
        this.isPulling = true;
        this.pullDirX = this.aiPlan.dirX;
        this.pullDirY = this.aiPlan.dirY;
        this.pullDistance = 0;
      }
      return;
    }

    if (this.turnPhase === 'AI_AIMING' && this.aiPlan) {
      this.aiTimer -= dt;
      const t = 1 - Math.max(0, this.aiTimer / 0.36);
      this.pullDistance = this.aiPlan.power * MAX_PULL_DISTANCE * t;
      if (this.aiTimer <= 0) {
        const plan = this.aiPlan;
        this.aiPlan = null;
        this.launchStriker(plan.dirX, plan.dirY, plan.power);
      }
    }
  }

  private updateKeyboardSlide(dt: number) {
    if (this.screen !== 'PLAYING' || !this.isHumanTurn() || this.dragMode === 'pull') return;
    const striker = this.getStriker();
    if (!striker || striker.pocketed) return;

    const seat = this.currentSeat;
    const isHoriz = isHorizontalSeat(seat);
    let move = 0;

    if (isHoriz) {
      if (this.heldKeys.has('arrowleft') || this.heldKeys.has('a')) move -= 1;
      if (this.heldKeys.has('arrowright') || this.heldKeys.has('d')) move += 1;
    } else {
      if (this.heldKeys.has('arrowup') || this.heldKeys.has('w') || this.heldKeys.has('arrowleft') || this.heldKeys.has('a')) move -= 1;
      if (this.heldKeys.has('arrowdown') || this.heldKeys.has('s') || this.heldKeys.has('arrowright') || this.heldKeys.has('d')) move += 1;
    }

    if (move !== 0) {
      const currentAxis = isHoriz ? striker.x : striker.y;
      const pos = getSeatStrikerPos(seat, currentAxis + move * 310 * dt);
      striker.x = pos.x;
      striker.y = pos.y;
      this.updateStrikerBlocked();
      this.pushHud(false);
    }
  }

  private startLoop() {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      if (document.hidden) {
        this.lastTimestamp = now;
        this.rafId = requestAnimationFrame(tick);
        return;
      }
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(FIXED_MAX_DT, Math.max(0.001, rawDt));

      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number) {
    this.timeSec += dt;

    if (this.screen === 'PAUSED') return;

    // Update decaying screen shake
    if (this.shakeMag > 0.08) {
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeMag *= Math.pow(0.0015, dt);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
    }

    // Update floating feedback texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      ft.y += ft.vy * dt;
      ft.vy *= 0.95;
      if (ft.life >= ft.maxLife) this.floatingTexts.splice(i, 1);
    }

    if (this.screen !== 'PLAYING') return;

    // Keyboard striker slide
    this.updateKeyboardSlide(dt);

    // AI choreography
    if (
      this.turnPhase === 'AI_THINKING' ||
      this.turnPhase === 'AI_SLIDING' ||
      this.turnPhase === 'AI_AIMING'
    ) {
      this.updateAI(dt);
      return;
    }

    // Active shot physics
    if (this.turnPhase === 'SHOT_RUNNING') {
      const active = stepPhysics(this.pieces, dt, this.currentShotResult, {
        onCoinCollision: (x, y, intensity, includesStriker) => {
          carromAudio.playCoinClack(intensity, includesStriker);
          if (intensity > 0.25) {
            this.spawnDustBurst(x, y, Math.round(2 + intensity * 4), '#FFF2D6', 75 * intensity);
          }
          if (intensity > 0.78 && includesStriker) {
            this.shakeMag = Math.max(this.shakeMag, intensity * 3.8);
          }
        },
        onWallCollision: (x, y, intensity) => {
          carromAudio.playWallBounce(intensity);
          if (intensity > 0.35) {
            this.spawnDustBurst(x, y, 3, '#EED5B0', 55 * intensity);
          }
        },
        onPocketed: (piece, px, py) => {
          const isQueen = piece.kind === 'queen';
          const isStriker = piece.kind === 'striker';
          carromAudio.playPocketDrop(isQueen);
          if (isQueen) {
            this.spawnDustBurst(px, py, 16, '#F2CE82', 130);
          } else if (isStriker) {
            this.spawnDustBurst(px, py, 14, '#FF8C7A', 110);
          } else {
            const col = piece.kind === 'white' ? '#FAF0DC' : '#C99A45';
            this.spawnDustBurst(px, py, 10, col, 95);
            this.spawnFloatingText(px, py, '+૧', piece.kind === 'white' ? '#FFF5E0' : '#E5BD72', 0.92);
          }
          this.pushHud(true);
        },
      });

      if (!active) {
        this.turnPhase = 'SETTLING';
        this.settleTimer = 0.28;
      }
      return;
    }

    if (this.turnPhase === 'SETTLING') {
      this.settleTimer -= dt;
      if (this.settleTimer <= 0) {
        this.resolveTurnAfterShot();
      }
    }
  }

  private render() {
    const showControls =
      this.screen === 'PLAYING' &&
      (this.isHumanTurn() || this.turnPhase === 'AI_AIMING');

    this.renderer.render(this.ctx, this.cssSize, this.dpr, {
      pieces: this.pieces,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      currentPlayer: this.currentPlayer,
      currentSeat: this.currentSeat,
      isFourPlayer: this.settings.mode === 'p4',
      seatNames: this.settings.teamConfig.playerNames,
      seatControllers: this.settings.teamConfig.seatControllers,
      showStrikerControls: showControls,
      strikerBlocked: this.strikerBlocked && this.isHumanTurn(),
      isPulling: this.isPulling,
      pullDirX: this.pullDirX,
      pullDirY: this.pullDirY,
      pullDistance: this.pullDistance,
      aimGuide: this.isHumanTurn() ? this.settings.aimGuide : false,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      isTitleShowcase: this.screen === 'TITLE_MENU',
      timeSec: this.timeSec,
    });
  }

  private pushHud(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 70) return;
    this.lastHudPush = now;

    const striker = this.getStriker();
    const axis = striker
      ? isHorizontalSeat(this.currentSeat)
        ? striker.x
        : striker.y
      : CENTER;
    const normX = Math.max(0, Math.min(1, (axis - BASELINE_MIN_X) / (BASELINE_MAX_X - BASELINE_MIN_X)));

    this.onHudChange({
      screen: this.screen,
      mode: this.settings.mode,
      difficulty: this.settings.difficulty,
      round: this.round,
      totalRounds: this.settings.totalRounds,
      currentPlayer: this.currentPlayer,
      currentSeat: this.currentSeat,
      teamConfig: cloneTeamConfig(this.settings.teamConfig),
      turnPhase: this.turnPhase,
      strikerNormalizedX: normX,
      strikerBlocked: this.strikerBlocked,
      whiteRemaining: this.countCoins('white'),
      blackRemaining: this.countCoins('black'),
      queenState: this.queenState,
      scores: [this.scores[0], this.scores[1]],
      fouls: [this.fouls[0], this.fouls[1]],
      penaltyDue: [this.penaltyDue[0], this.penaltyDue[1]],
      message: this.message,
      roundSummary: this.roundSummary,
      matchWinner: this.matchWinner,
      soundMuted: this.settings.soundMuted,
      aimGuide: this.settings.aimGuide,
      isPulling: this.isPulling,
      pullPower: Math.max(0, Math.min(1, this.pullDistance / MAX_PULL_DISTANCE)),
      stats: { ...this.stats },
    });
  }
}
