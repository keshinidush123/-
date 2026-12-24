import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Crosshair,
  Pause,
  Play,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CarromTitleLockup } from './components/CarromTitleLockup.tsx';
import {
  GameOverModal,
  PauseModal,
  RoundSummaryModal,
  RulesModal,
} from './components/GameModals.tsx';
import { TeamSetupModal } from './components/TeamSetupModal.tsx';
import { OfflineNotice, PWAInstallButton } from './components/PWAInstallButton.tsx';
import {
  DEFAULT_TEAM_CONFIG,
  DIFFICULTY_LABELS,
  PLAYER_NAMES_AI,
  PLAYER_NAMES_PVP,
  SEAT_SIDE_LABELS,
  isHorizontalSeat,
} from './game/constants.ts';
import { cloneTeamConfig } from './game/storage.ts';
import { CarromEngine } from './game/engine.ts';
import type { Difficulty, HudSnapshot } from './game/types.ts';

function toGujaratiDigits(n: number | string): string {
  const map = ['૦', '૧', '૨', '૩', '૪', '૫', '૬', '૭', '૮', '૯'];
  return String(n).replace(/\d/g, (d) => map[Number(d)]);
}

const BACKDROP_URL = '/src/assets/images/carrom_table_backdrop_1798108841088.jpg';

const INITIAL_HUD: HudSnapshot = {
  screen: 'TITLE_MENU',
  mode: 'ai',
  difficulty: 'medium',
  round: 1,
  totalRounds: 3,
  currentPlayer: 0,
  currentSeat: 0,
  teamConfig: cloneTeamConfig(DEFAULT_TEAM_CONFIG),
  turnPhase: 'PLACE_AIM',
  strikerNormalizedX: 0.5,
  strikerBlocked: false,
  whiteRemaining: 9,
  blackRemaining: 9,
  queenState: 'board',
  scores: [0, 0],
  fouls: [0, 0],
  penaltyDue: [0, 0],
  message: '',
  roundSummary: null,
  matchWinner: null,
  soundMuted: false,
  aimGuide: true,
  isPulling: false,
  pullPower: 0,
  stats: {
    matchesPlayed: 0,
    wins: 0,
    bestScore: 0,
    queensCovered: 0,
  },
};

function CoinDot({ kind }: { kind: 'white' | 'black' | 'queen' }) {
  if (kind === 'white') {
    return (
      <span
        className="inline-block h-3.5 w-3.5 rounded-full border border-[#9F8052] shrink-0"
        style={{
          background: 'radial-gradient(circle at 35% 32%, #FAF0DC 0%, #E3CFA9 70%, #B99C6B 100%)',
        }}
        aria-hidden="true"
      />
    );
  }
  if (kind === 'black') {
    return (
      <span
        className="inline-block h-3.5 w-3.5 rounded-full border border-[#0B0908] shrink-0"
        style={{
          background: 'radial-gradient(circle at 35% 32%, #5A534C 0%, #24211E 70%, #110F0D 100%)',
        }}
        aria-hidden="true"
      />
    );
  }
  return (
    <span
      className="inline-block h-3.5 w-3.5 rounded-full border border-[#F2CE82] shrink-0"
      style={{
        background: 'radial-gradient(circle at 35% 32%, #EF675A 0%, #AE2B20 70%, #6E1710 100%)',
      }}
      aria-hidden="true"
    />
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CarromEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showRules, setShowRules] = useState(false);
  const [showTeamSetup, setShowTeamSetup] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new CarromEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const hasP4Bots =
    hud.mode === 'p4' && hud.teamConfig.seatControllers.some((c) => c === 'ai');
  const names =
    hud.mode === 'p4'
      ? hud.teamConfig.teamNames
      : hud.mode === 'ai'
        ? PLAYER_NAMES_AI
        : PLAYER_NAMES_PVP;
  const activeTurnLabel =
    hud.mode === 'p4'
      ? `${hud.teamConfig.playerNames[hud.currentSeat]} (${SEAT_SIDE_LABELS[hud.currentSeat]})`
      : names[hud.currentPlayer];
  const isSideSeat = hud.mode === 'p4' && !isHorizontalSeat(hud.currentSeat);
  const isCurrentSeatBot =
    hud.mode === 'p4'
      ? hud.teamConfig.seatControllers[hud.currentSeat] === 'ai'
      : hud.mode === 'ai' && hud.currentPlayer === 1;
  const isPlaying = hud.screen !== 'TITLE_MENU';
  const showRail =
    hud.screen === 'PLAYING' && hud.turnPhase === 'PLACE_AIM' && !isCurrentSeatBot;

  const queenLabel =
    hud.queenState === 'board'
      ? 'બોર્ડ પર'
      : hud.queenState === 'pending_0'
        ? `${names[0]}એ કવર બાકી`
        : hud.queenState === 'pending_1'
          ? `${names[1]}એ કવર બાકી`
          : hud.queenState === 'covered_0'
            ? `${names[0]}ને +૩`
            : `${names[1]}ને +૩`;

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#140F0C] text-[#F4E9D8]">
      {/* Smoked teak veranda backdrop photograph with calm espresso scrim */}
      <img
        src={BACKDROP_URL}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-75"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(20, 14, 10, 0.25) 0%, rgba(16, 11, 8, 0.72) 72%, rgba(10, 7, 5, 0.92) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Full-viewport Game Layout */}
      <main
        className={`relative z-10 flex h-full w-full flex-col items-center justify-center ${
          isPlaying
            ? 'px-3 py-2 lg:flex-row lg:items-center lg:justify-center lg:gap-8 lg:px-8 lg:py-4'
            : 'gap-6 px-5 py-6 lg:flex-row lg:items-center lg:justify-center lg:gap-14 lg:px-12'
        }`}
      >
        {/* LEFT PANEL — Title Menu Controls OR Active Playing Scoreboard (Desktop) */}
        {!isPlaying ? (
          <section className="carrom-enter z-20 flex w-full max-w-[400px] shrink-0 flex-col gap-5">
            <CarromTitleLockup />

            {/* Mode selector */}
            <div className="space-y-4 pt-1">
              <div>
                <div className="mb-1.5 text-xs font-medium text-[#D8C7AE]/80">રમતનો પ્રકાર</div>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-black/35 p-1 border border-[#C99A45]/20">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.setMode('ai')}
                    className={`rounded-md px-2 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      hud.mode === 'ai'
                        ? 'bg-[#C99A45] text-[#1A120D] shadow-sm'
                        : 'text-[#E7D8C2] hover:bg-white/5'
                    }`}
                  >
                    કમ્પ્યુટર
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.setMode('pvp')}
                    className={`rounded-md px-2 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      hud.mode === 'pvp'
                        ? 'bg-[#C99A45] text-[#1A120D] shadow-sm'
                        : 'text-[#E7D8C2] hover:bg-white/5'
                    }`}
                  >
                    ૨ ખેલાડી
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.setMode('p4')}
                    className={`rounded-md px-2 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      hud.mode === 'p4'
                        ? 'bg-[#C99A45] text-[#1A120D] shadow-sm'
                        : 'text-[#E7D8C2] hover:bg-white/5'
                    }`}
                  >
                    ૪ ખેલાડી
                  </button>
                </div>
              </div>

              {/* Team Builder card summary when in 4-player mode */}
              {hud.mode === 'p4' && (
                <div className="rounded-lg border border-[#C99A45]/25 bg-black/30 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 text-xs text-[#E7D8C2]">
                      <div className="flex items-center gap-1.5">
                        <CoinDot kind="white" />
                        <span className="font-semibold text-[#FAF0DC] truncate">
                          {hud.teamConfig.teamNames[0]}
                        </span>
                        <span className="text-[#D8C7AE]/70 truncate">
                          {hud.teamConfig.playerNames[0]} · {hud.teamConfig.playerNames[2]}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <CoinDot kind="black" />
                        <span className="font-semibold text-[#FAF0DC] truncate">
                          {hud.teamConfig.teamNames[1]}
                        </span>
                        <span className="text-[#D8C7AE]/70 truncate">
                          {hud.teamConfig.playerNames[1]} · {hud.teamConfig.playerNames[3]}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowTeamSetup(true)}
                      className="flex shrink-0 items-center gap-1.5 rounded-md border border-[#C99A45]/45 bg-[#2B1F17] px-3 py-2 text-xs font-medium text-[#F2CE82] hover:bg-[#3A291E] transition-colors whitespace-nowrap"
                    >
                      <Users className="h-3.5 w-3.5" />
                      ટીમ બનાવો
                    </button>
                  </div>
                </div>
              )}

              {/* Difficulty selector (when playing vs AI OR when p4 includes any Bot seat) */}
              {(hud.mode === 'ai' || hasP4Bots) && (
                <div>
                  <div className="mb-1.5 text-xs font-medium text-[#D8C7AE]/80">
                    {hud.mode === 'p4' ? 'બોટ કઠિનતા સ્તર' : 'કઠિનતા સ્તર'}
                  </div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-black/35 p-1 border border-[#C99A45]/20">
                    {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => engineRef.current?.setDifficulty(d)}
                        className={`rounded-md px-2 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                          hud.difficulty === d
                            ? 'bg-[#F4E9D8] text-[#1A120D] shadow-sm'
                            : 'text-[#E7D8C2] hover:bg-white/5'
                        }`}
                      >
                        {DIFFICULTY_LABELS[d]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Total rounds selector */}
              <div>
                <div className="mb-1.5 text-xs font-medium text-[#D8C7AE]/80">રાઉન્ડની સંખ્યા</div>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-black/35 p-1 border border-[#C99A45]/20">
                  {([1, 3, 5] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => engineRef.current?.setTotalRounds(r)}
                      className={`rounded-md px-2 py-2 text-sm font-medium transition-colors whitespace-nowrap tabular-nums ${
                        hud.totalRounds === r
                          ? 'bg-[#F4E9D8] text-[#1A120D] shadow-sm'
                          : 'text-[#E7D8C2] hover:bg-white/5'
                      }`}
                    >
                      {toGujaratiDigits(r)} રાઉન્ડ
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Primary CTA */}
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => engineRef.current?.startNewMatch()}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#C23B2B] px-6 py-3.5 text-base font-bold text-[#FFF8EB] shadow-lg shadow-black/40 hover:bg-[#D14534] active:scale-[0.99] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E5BD72]"
              >
                <Play className="h-5 w-5 fill-current" />
                રમત શરૂ કરો
              </button>
              <button
                type="button"
                onClick={() => setShowRules(true)}
                className="flex h-[52px] items-center justify-center gap-1.5 rounded-lg border border-[#C99A45]/35 bg-black/30 px-4 text-sm font-medium text-[#F4E9D8] hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-4 w-4 text-[#E5BD72]" />
                નિયમો
              </button>
            </div>

            {/* Lifetime unboxed stats + install button + single flat control hint */}
            <div className="space-y-2.5 border-t border-[#C99A45]/20 pt-3 text-xs text-[#D8C7AE]/80">
              {hud.stats.matchesPlayed > 0 && (
                <div className="flex flex-wrap items-center gap-2 tabular-nums text-[#E7D8C2]">
                  <span>મેચ: {toGujaratiDigits(hud.stats.matchesPlayed)}</span>
                  <span aria-hidden="true">·</span>
                  <span>જીત: {toGujaratiDigits(hud.stats.wins)}</span>
                  <span aria-hidden="true">·</span>
                  <span>શ્રેષ્ઠ: {toGujaratiDigits(hud.stats.bestScore)}</span>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[#D8C7AE]/70">
                  સ્ટ્રાઈકર પાછળ ખેંચીને મારો · ← → ખસેડો · Esc વિરામ
                </div>
                <PWAInstallButton />
              </div>
            </div>
          </section>
        ) : (
          /* ACTIVE PLAY: Slim Top HUD on Mobile / Quiet Left Panel on Desktop */
          <aside className="flex w-full shrink-0 flex-row items-center justify-between gap-2 pb-1.5 lg:w-[228px] lg:flex-col lg:items-stretch lg:justify-center lg:gap-5 lg:pb-0">
            {/* Desktop brand mark */}
            <div className="hidden lg:block border-b border-[#C99A45]/20 pb-3">
              <CarromTitleLockup compact />
              <div className="mt-2 flex items-center gap-2 text-xs text-[#D8C7AE]/80 tabular-nums">
                <span>રાઉન્ડ {toGujaratiDigits(hud.round)}/{toGujaratiDigits(hud.totalRounds)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {hud.mode === 'ai'
                    ? DIFFICULTY_LABELS[hud.difficulty]
                    : hud.mode === 'p4'
                      ? '૪ ખેલાડી'
                      : '૨ ખેલાડી'}
                </span>
              </div>
            </div>

            {/* Player / Team 1 (White) Scorecard */}
            <div
              className={`flex flex-1 items-center justify-between rounded-lg border px-3 py-2 transition-colors lg:flex-none lg:flex-col lg:items-stretch lg:p-3.5 ${
                hud.currentPlayer === 0
                  ? 'border-[#C99A45]/80 bg-[#271C15]/92 shadow-md'
                  : 'border-white/10 bg-black/35 opacity-80'
              }`}
            >
              <div className="flex items-center gap-2">
                <CoinDot kind="white" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#FAF0DC]">{names[0]}</div>
                  <div className="hidden text-[11px] text-[#D8C7AE]/75 lg:block">
                    {hud.currentPlayer === 0
                      ? hud.mode === 'p4'
                        ? `વારો: ${activeTurnLabel}`
                        : 'હવે તમારો વારો'
                      : 'સફેદ કૂકરી'}
                  </div>
                </div>
              </div>
              <div className="flex items-baseline gap-3 lg:mt-3 lg:justify-between lg:border-t lg:border-white/10 lg:pt-2.5">
                <span className="text-xs text-[#D8C7AE]/80 tabular-nums">
                  બાકી: {toGujaratiDigits(hud.whiteRemaining)}
                </span>
                <span className="font-display text-2xl font-bold text-[#E5BD72] tabular-nums leading-none">
                  {toGujaratiDigits(hud.scores[0])}
                </span>
              </div>
            </div>

            {/* Player / Team 2 (Black) Scorecard */}
            <div
              className={`flex flex-1 items-center justify-between rounded-lg border px-3 py-2 transition-colors lg:flex-none lg:flex-col lg:items-stretch lg:p-3.5 ${
                hud.currentPlayer === 1
                  ? 'border-[#C99A45]/80 bg-[#271C15]/92 shadow-md'
                  : 'border-white/10 bg-black/35 opacity-80'
              }`}
            >
              <div className="flex items-center gap-2">
                <CoinDot kind="black" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#FAF0DC]">{names[1]}</div>
                  <div className="hidden text-[11px] text-[#D8C7AE]/75 lg:block">
                    {hud.currentPlayer === 1
                      ? hud.mode === 'p4'
                        ? `વારો: ${activeTurnLabel}`
                        : 'વારો ચાલુ છે'
                      : 'કાળી કૂકરી'}
                  </div>
                </div>
              </div>
              <div className="flex items-baseline gap-3 lg:mt-3 lg:justify-between lg:border-t lg:border-white/10 lg:pt-2.5">
                <span className="text-xs text-[#D8C7AE]/80 tabular-nums">
                  બાકી: {toGujaratiDigits(hud.blackRemaining)}
                </span>
                <span className="font-display text-2xl font-bold text-[#E5BD72] tabular-nums leading-none">
                  {toGujaratiDigits(hud.scores[1])}
                </span>
              </div>
            </div>

            {/* Queen status (desktop) */}
            <div className="hidden lg:flex items-center justify-between border-t border-[#C99A45]/20 pt-3 text-xs">
              <span className="flex items-center gap-2 text-[#D8C7AE]/85">
                <CoinDot kind="queen" />
                રાણી
              </span>
              <span className="font-medium text-[#FAF0DC]">{queenLabel}</span>
            </div>

            {/* Mobile quick pause button */}
            <button
              type="button"
              onClick={() => engineRef.current?.togglePause()}
              aria-label="વિરામ"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-black/40 text-[#FAF0DC] lg:hidden"
            >
              <Pause className="h-4 w-4" />
            </button>
          </aside>
        )}

        {/* CENTER — LIVE TACTILE CARROM BOARD CANVAS */}
        <section
          className={`flex flex-col items-center justify-center ${
            isPlaying ? 'w-full max-w-[min(calc(100vh-124px),94vw)] lg:max-w-[min(calc(100vh-88px),calc(100vw-540px))]' : 'hidden sm:flex sm:w-[340px] lg:w-[min(calc(100vh-84px),560px)]'
          }`}
        >
          {/* Isolated Canvas Wrapper (never re-rendered by physics loop) */}
          <div className="relative aspect-square w-full overflow-hidden rounded-[22px] shadow-[0_26px_70px_rgba(0,0,0,0.72),0_4px_18px_rgba(0,0,0,0.5)]">
            <canvas
              ref={canvasRef}
              className={`block h-full w-full ${
                isPlaying && showRail ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
              }`}
              style={{ touchAction: 'none' }}
              aria-label="કેરમ બોર્ડ"
            />
          </div>

          {/* Slim Tactile Brass Striker Rail (below board during human turn) */}
          {isPlaying && (
            <div className="mt-2 flex w-full max-w-[440px] flex-col items-center gap-1 px-2">
              <div className="flex w-full items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.002}
                  value={hud.strikerNormalizedX}
                  disabled={!showRail}
                  onChange={(e) => engineRef.current?.setStrikerNormalizedX(parseFloat(e.target.value))}
                  aria-label="સ્ટ્રાઈકર સ્થાન"
                  className={`carrom-rail flex-1 ${!showRail ? 'opacity-35 cursor-not-allowed' : ''}`}
                />
              </div>

              {/* Quiet single-line status message / shot power feedback */}
              <div className="flex h-5 w-full items-center justify-between text-xs text-[#E7D8C2]/85">
                <span className="truncate">
                  {hud.strikerBlocked && showRail
                    ? 'કૂકરી નડે છે — સ્ટ્રાઈકર બાજુ પર ખસેડો'
                    : hud.isPulling && showRail
                      ? `શક્તિ: ${toGujaratiDigits(Math.round(hud.pullPower * 100))}%`
                      : hud.message ||
                        (isSideSeat
                          ? `${activeTurnLabel} — ↑ ↓ કીથી સ્ટ્રાઈકર ખસેડો`
                          : `${activeTurnLabel}નો વારો`)}
                </span>
                <span className="shrink-0 pl-2 text-[#D8C7AE]/70 lg:hidden tabular-nums">
                  રા. {toGujaratiDigits(hud.round)}/{toGujaratiDigits(hud.totalRounds)}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT PANEL — Quiet Utility Action Controls (Desktop) */}
        {isPlaying && (
          <aside className="hidden lg:flex w-[200px] shrink-0 flex-col items-stretch justify-center gap-2.5">
            <button
              type="button"
              onClick={() => engineRef.current?.togglePause()}
              className="flex items-center gap-2.5 rounded-lg border border-[#C99A45]/30 bg-black/35 px-4 py-2.5 text-sm font-medium text-[#FAF0DC] hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <Pause className="h-4 w-4 text-[#E5BD72]" />
              વિરામ (Esc)
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.restartCurrentBoard()}
              className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-black/30 px-4 py-2.5 text-sm text-[#E7D8C2] hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 text-[#D8C7AE]" />
              નવું બોર્ડ (R)
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleAimGuide()}
              className="flex items-center justify-between rounded-lg border border-white/10 bg-black/30 px-4 py-2.5 text-sm text-[#E7D8C2] hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <span className="flex items-center gap-2.5">
                <Crosshair className={`h-4 w-4 ${hud.aimGuide ? 'text-[#E5BD72]' : 'text-[#D8C7AE]'}`} />
                નિશાન લાઈન
              </span>
              <span className="text-xs text-[#D8C7AE]/80">{hud.aimGuide ? 'ચાલુ' : 'બંધ'}</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              className="flex items-center justify-between rounded-lg border border-white/10 bg-black/30 px-4 py-2.5 text-sm text-[#E7D8C2] hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <span className="flex items-center gap-2.5">
                {hud.soundMuted ? (
                  <VolumeX className="h-4 w-4 text-[#D8C7AE]" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#E5BD72]" />
                )}
                અવાજ
              </span>
              <span className="text-xs text-[#D8C7AE]/80">{hud.soundMuted ? 'બંધ' : 'ચાલુ'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-black/30 px-4 py-2.5 text-sm text-[#E7D8C2] hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <BookOpen className="h-4 w-4 text-[#D8C7AE]" />
              નિયમો
            </button>

            {/* Flat unboxed control hint */}
            <div className="mt-4 border-t border-[#C99A45]/20 pt-3 text-xs leading-relaxed text-[#D8C7AE]/70">
              સ્ટ્રાઈકરને પાછળ ખેંચીને મારો. ← → કીથી ખસેડો.
            </div>
          </aside>
        )}
      </main>

      {/* Modals */}
      <OfflineNotice />
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}

      {showTeamSetup && (
        <TeamSetupModal
          initialConfig={hud.teamConfig}
          onSave={(cfg) => engineRef.current?.setTeamConfig(cfg)}
          onClose={() => setShowTeamSetup(false)}
        />
      )}

      {hud.screen === 'PAUSED' && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.restartCurrentBoard()}
          onHome={() => engineRef.current?.goToTitle()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleAimGuide={() => engineRef.current?.toggleAimGuide()}
        />
      )}

      {hud.screen === 'ROUND_SUMMARY' && (
        <RoundSummaryModal
          hud={hud}
          onNextRound={() => engineRef.current?.startNextRound()}
          onHome={() => engineRef.current?.goToTitle()}
        />
      )}

      {hud.screen === 'GAME_OVER' && (
        <GameOverModal
          hud={hud}
          onPlayAgain={() => engineRef.current?.startNewMatch()}
          onHome={() => engineRef.current?.goToTitle()}
        />
      )}
    </div>
  );
}
