import { RotateCcw, Play, Home, X, Volume2, VolumeX, Crosshair, Trophy } from 'lucide-react';
import type { HudSnapshot } from '../game/types.ts';
import { PLAYER_NAMES_AI, PLAYER_NAMES_PVP } from '../game/constants.ts';

function toGujaratiDigits(n: number | string): string {
  const map = ['૦', '૧', '૨', '૩', '૪', '૫', '૬', '૭', '૮', '૯'];
  return String(n).replace(/\d/g, (d) => map[Number(d)]);
}

interface RulesModalProps {
  onClose: () => void;
}

export function RulesModal({ onClose }: RulesModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-title"
      onClick={onClose}
    >
      <div
        className="carrom-enter w-full max-w-md rounded-xl border border-[#C99A45]/35 bg-[#1D1511] p-6 text-[#F4E9D8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#C99A45]/20 pb-3">
          <h2 id="rules-title" className="font-display text-2xl font-bold text-[#FAF0DC]">
            રમતના નિયમો
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="બંધ કરો"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#D8C7AE] hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#C99A45]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5 text-sm leading-relaxed text-[#E7D8C2]">
          <div>
            <div className="font-semibold text-[#E5BD72]">૧. રમતનો હેતુ</div>
            <p className="text-[#D8C7AE]/90">
              સફેદ (તમે) અથવા કાળી (સામેના ખેલાડી) — તમારી બધી ૯ કૂકરીઓ સૌથી પહેલા પોકેટમાં નાખો.
            </p>
          </div>
          <div>
            <div className="font-semibold text-[#E5BD72]">૨. સ્ટ્રાઈકર કેવી રીતે ચલાવવો</div>
            <p className="text-[#D8C7AE]/90">
              સ્ટ્રાઈકરને નીચેની લાઈન પર ડાબે-જમણે ખસેડો (અથવા ← → કી દબાવો). નિશાન લેવા સ્ટ્રાઈકરને પાછળ ખેંચો અને છોડી દો.
            </p>
          </div>
          <div>
            <div className="font-semibold text-[#E5BD72]">૩. રાણી (Queen) નો નિયમ</div>
            <p className="text-[#D8C7AE]/90">
              લાલ રાણી પોકેટમાં નાખ્યા પછી તરત જ બીજા શોટમાં (અથવા તે જ શોટમાં) તમારી એક કૂકરી નાખીને તેને &quot;કવર&quot; કરવી પડે છે. કવર થાય તો +૩ બોનસ પોઈન્ટ મળે, નહીંતર રાણી વચ્ચે પાછી મૂકાય છે.
            </p>
          </div>
          <div>
            <div className="font-semibold text-[#E5BD72]">૪. ફાઉલ અને દંડ</div>
            <p className="text-[#D8C7AE]/90">
              જો સ્ટ્રાઈકર પોકેટમાં પડી જાય તો ફાઉલ ગણાય છે — તમારો વારો બદલાય છે અને તમારી ૧ કૂકરી બોર્ડની વચ્ચે પાછી મૂકાય છે.
            </p>
          </div>
          <div>
            <div className="font-semibold text-[#E5BD72]">૫. સ્કોરિંગ</div>
            <p className="text-[#D8C7AE]/90">
              બોર્ડ જીતનારને સામેના ખેલાડીની બાકી રહેલી દરેક કૂકરી દીઠ ૧ પોઈન્ટ + જો રાણી કવર કરી હોય તો ૩ વધારાના પોઈન્ટ મળે છે.
            </p>
          </div>
          <div>
            <div className="font-semibold text-[#E5BD72]">૬. ૪ ખેલાડી (ટીમ રમત)</div>
            <p className="text-[#D8C7AE]/90">
              ખેલાડી ૧ (નીચે) અને ૩ (ઉપર) સફેદ ટીમમાં, જ્યારે ખેલાડી ૨ (ડાબે) અને ૪ (જમણે) કાળી ટીમમાં રહે છે. ઘડિયાળની દિશામાં ચારેય બાજુથી વારો આવે છે.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-lg bg-[#C23B2B] px-4 py-2.5 text-sm font-semibold text-[#FFF8EB] hover:bg-[#D14534] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E5BD72]"
        >
          સમજાઈ ગયું
        </button>
      </div>
    </div>
  );
}

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
  onToggleMute: () => void;
  onToggleAimGuide: () => void;
}

export function PauseModal({
  hud,
  onResume,
  onRestart,
  onHome,
  onToggleMute,
  onToggleAimGuide,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="carrom-enter w-full max-w-sm rounded-xl border border-[#C99A45]/35 bg-[#1D1511] p-6 text-[#F4E9D8] shadow-2xl">
        <div className="border-b border-[#C99A45]/20 pb-3">
          <h2 id="pause-title" className="font-display text-3xl font-bold text-[#FAF0DC]">
            રમત રોકાઈ છે
          </h2>
          <p className="mt-1 text-xs text-[#D8C7AE]/80 tabular-nums">
            રાઉન્ડ {toGujaratiDigits(hud.round)} / {toGujaratiDigits(hud.totalRounds)} · સ્કોર{' '}
            {toGujaratiDigits(hud.scores[0])} - {toGujaratiDigits(hud.scores[1])}
          </p>
        </div>

        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            onClick={onToggleMute}
            className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-[#F4E9D8] hover:bg-white/10 transition-colors"
          >
            <span className="flex items-center gap-2.5">
              {hud.soundMuted ? <VolumeX className="h-4 w-4 text-[#D8C7AE]" /> : <Volume2 className="h-4 w-4 text-[#E5BD72]" />}
              અવાજ
            </span>
            <span className="text-xs font-medium text-[#D8C7AE]">
              {hud.soundMuted ? 'બંધ' : 'ચાલુ'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleAimGuide}
            className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-[#F4E9D8] hover:bg-white/10 transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <Crosshair className={`h-4 w-4 ${hud.aimGuide ? 'text-[#E5BD72]' : 'text-[#D8C7AE]'}`} />
              નિશાન લાઈન (Guide)
            </span>
            <span className="text-xs font-medium text-[#D8C7AE]">
              {hud.aimGuide ? 'ચાલુ' : 'બંધ'}
            </span>
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#C23B2B] px-4 py-2.5 text-sm font-semibold text-[#FFF8EB] hover:bg-[#D14534] transition-colors whitespace-nowrap"
          >
            <Play className="h-4 w-4" />
            ચાલુ રાખો
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#C99A45]/35 bg-[#2A1F19] px-4 py-2.5 text-sm font-medium text-[#F4E9D8] hover:bg-[#382921] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            બોર્ડ ફરી ગોઠવો
          </button>
          <button
            type="button"
            onClick={onHome}
            className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-[#D8C7AE] hover:bg-white/5 hover:text-white transition-colors whitespace-nowrap"
          >
            <Home className="h-4 w-4" />
            મુખ્ય મેનુ
          </button>
        </div>
      </div>
    </div>
  );
}

interface RoundSummaryModalProps {
  hud: HudSnapshot;
  onNextRound: () => void;
  onHome: () => void;
}

export function RoundSummaryModal({ hud, onNextRound, onHome }: RoundSummaryModalProps) {
  const s = hud.roundSummary;
  if (!s) return null;

  const names =
    hud.mode === 'p4'
      ? hud.teamConfig.teamNames
      : hud.mode === 'ai'
        ? PLAYER_NAMES_AI
        : PLAYER_NAMES_PVP;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="round-title"
    >
      <div className="carrom-enter w-full max-w-sm rounded-xl border border-[#C99A45]/40 bg-[#1D1511] p-6 text-[#F4E9D8] shadow-2xl">
        <div className="border-b border-[#C99A45]/20 pb-3 text-center">
          <div className="text-xs font-medium text-[#E5BD72]">
            રાઉન્ડ {toGujaratiDigits(s.round)} / {toGujaratiDigits(hud.totalRounds)} પૂર્ણ
          </div>
          <h2 id="round-title" className="mt-1 font-display text-3xl font-bold text-[#FAF0DC]">
            {s.winnerName} જીત્યા!
          </h2>
        </div>

        <div className="mt-4 space-y-2 text-sm text-[#E7D8C2]">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span>સામેની બાકી કૂકરીઓ</span>
            <span className="font-semibold tabular-nums">+{toGujaratiDigits(Math.max(1, s.opponentCoinsLeft))}</span>
          </div>
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span>રાણી બોનસ</span>
            <span className="font-semibold text-[#E5BD72] tabular-nums">
              {s.queenBonus ? '+૩' : '૦'}
            </span>
          </div>
          <div className="flex items-center justify-between pt-1 text-base font-bold text-[#FAF0DC]">
            <span>આ રાઉન્ડના પોઈન્ટ</span>
            <span className="text-[#E5BD72] tabular-nums">+{toGujaratiDigits(s.pointsAwarded)}</span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-around rounded-lg bg-black/25 py-3 text-center">
          <div>
            <div className="text-xs text-[#D8C7AE]/80">{names[0]}</div>
            <div className="font-display text-2xl font-bold text-[#FAF0DC] tabular-nums">
              {toGujaratiDigits(hud.scores[0])}
            </div>
          </div>
          <div className="h-8 w-px bg-[#C99A45]/25" />
          <div>
            <div className="text-xs text-[#D8C7AE]/80">{names[1]}</div>
            <div className="font-display text-2xl font-bold text-[#FAF0DC] tabular-nums">
              {toGujaratiDigits(hud.scores[1])}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onNextRound}
            className="w-full rounded-lg bg-[#C23B2B] px-4 py-2.5 text-sm font-semibold text-[#FFF8EB] hover:bg-[#D14534] transition-colors whitespace-nowrap"
          >
            આગલો રાઉન્ડ ({toGujaratiDigits(hud.round + 1)})
          </button>
          <button
            type="button"
            onClick={onHome}
            className="w-full rounded-lg px-4 py-2 text-sm text-[#D8C7AE] hover:bg-white/5 hover:text-white transition-colors whitespace-nowrap"
          >
            મુખ્ય મેનુ
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  hud: HudSnapshot;
  onPlayAgain: () => void;
  onHome: () => void;
}

export function GameOverModal({ hud, onPlayAgain, onHome }: GameOverModalProps) {
  const names =
    hud.mode === 'p4'
      ? hud.teamConfig.teamNames
      : hud.mode === 'ai'
        ? PLAYER_NAMES_AI
        : PLAYER_NAMES_PVP;
  const heading =
    hud.matchWinner === 'draw'
      ? 'રમત બરાબર રહી!'
      : `${names[hud.matchWinner ?? 0]} ચેમ્પિયન!`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="carrom-enter w-full max-w-sm rounded-xl border border-[#C99A45]/45 bg-[#1D1511] p-6 text-[#F4E9D8] shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#C99A45]/50 bg-[#C99A45]/15 text-[#E5BD72]">
            <Trophy className="h-7 w-7" />
          </div>
          <div className="mt-3 text-xs font-medium text-[#E5BD72]">
            મેચ સમાપ્ત · {toGujaratiDigits(hud.totalRounds)} રાઉન્ડ
          </div>
          <h2 id="gameover-title" className="mt-1 font-display text-3xl font-bold text-[#FAF0DC]">
            {heading}
          </h2>
        </div>

        <div className="mt-5 flex items-center justify-around rounded-lg bg-black/25 py-3.5 text-center">
          <div>
            <div className="text-xs text-[#D8C7AE]/80">{names[0]}</div>
            <div className="font-display text-3xl font-bold text-[#FAF0DC] tabular-nums">
              {toGujaratiDigits(hud.scores[0])}
            </div>
            <div className="text-[11px] text-[#D8C7AE]/60 tabular-nums">
              ફાઉલ: {toGujaratiDigits(hud.fouls[0])}
            </div>
          </div>
          <div className="h-10 w-px bg-[#C99A45]/25" />
          <div>
            <div className="text-xs text-[#D8C7AE]/80">{names[1]}</div>
            <div className="font-display text-3xl font-bold text-[#FAF0DC] tabular-nums">
              {toGujaratiDigits(hud.scores[1])}
            </div>
            <div className="text-[11px] text-[#D8C7AE]/60 tabular-nums">
              ફાઉલ: {toGujaratiDigits(hud.fouls[1])}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-center gap-2 text-xs text-[#D8C7AE]/80 tabular-nums">
          <span>કુલ જીત: {toGujaratiDigits(hud.stats.wins)}</span>
          <span aria-hidden="true">·</span>
          <span>શ્રેષ્ઠ સ્કોર: {toGujaratiDigits(hud.stats.bestScore)}</span>
          <span aria-hidden="true">·</span>
          <span>રાણી કવર: {toGujaratiDigits(hud.stats.queensCovered)}</span>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#C23B2B] px-4 py-2.5 text-sm font-semibold text-[#FFF8EB] hover:bg-[#D14534] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            ફરી રમો
          </button>
          <button
            type="button"
            onClick={onHome}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-sm text-[#D8C7AE] hover:bg-white/5 hover:text-white transition-colors whitespace-nowrap"
          >
            <Home className="h-4 w-4" />
            મુખ્ય મેનુ
          </button>
        </div>
      </div>
    </div>
  );
}
