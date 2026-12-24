import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeftRight, Bot, RotateCcw, User, X } from 'lucide-react';
import { DEFAULT_TEAM_CONFIG, SEAT_SIDE_LABELS } from '../game/constants.ts';
import { cloneTeamConfig } from '../game/storage.ts';
import type { SeatController, SeatId, TeamConfig } from '../game/types.ts';

interface TeamSetupModalProps {
  initialConfig: TeamConfig;
  onSave: (config: TeamConfig) => void;
  onClose: () => void;
}

export function TeamSetupModal({ initialConfig, onSave, onClose }: TeamSetupModalProps) {
  const [draft, setDraft] = useState<TeamConfig>(() => cloneTeamConfig(initialConfig));

  const updateTeamName = (teamIdx: 0 | 1, value: string) => {
    setDraft((prev) => {
      const next = cloneTeamConfig(prev);
      next.teamNames[teamIdx] = value.slice(0, 18);
      return next;
    });
  };

  const updatePlayerName = (seat: SeatId, value: string) => {
    setDraft((prev) => {
      const next = cloneTeamConfig(prev);
      next.playerNames[seat] = value.slice(0, 14);
      return next;
    });
  };

  const toggleSeatController = (seat: SeatId, ctrl: SeatController) => {
    setDraft((prev) => {
      const next = cloneTeamConfig(prev);
      next.seatControllers[seat] = ctrl;
      return next;
    });
  };

  const handleSwapPartners = () => {
    // Swap Seat 2 (Top / Team 1) with Seat 3 (Right / Team 2) to remix partnerships
    setDraft((prev) => {
      const next = cloneTeamConfig(prev);
      const tmpName = next.playerNames[2];
      const tmpCtrl = next.seatControllers[2];
      next.playerNames[2] = next.playerNames[3];
      next.seatControllers[2] = next.seatControllers[3];
      next.playerNames[3] = tmpName;
      next.seatControllers[3] = tmpCtrl;
      return next;
    });
  };

  const handleReset = () => {
    setDraft(cloneTeamConfig(DEFAULT_TEAM_CONFIG));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned: TeamConfig = {
      teamNames: [
        draft.teamNames[0].trim() || DEFAULT_TEAM_CONFIG.teamNames[0],
        draft.teamNames[1].trim() || DEFAULT_TEAM_CONFIG.teamNames[1],
      ],
      playerNames: [
        draft.playerNames[0].trim() || DEFAULT_TEAM_CONFIG.playerNames[0],
        draft.playerNames[1].trim() || DEFAULT_TEAM_CONFIG.playerNames[1],
        draft.playerNames[2].trim() || DEFAULT_TEAM_CONFIG.playerNames[2],
        draft.playerNames[3].trim() || DEFAULT_TEAM_CONFIG.playerNames[3],
      ],
      seatControllers: draft.seatControllers,
    };
    onSave(cleaned);
    onClose();
  };

  const renderSeatEditor = (seat: SeatId) => {
    const isBot = draft.seatControllers[seat] === 'ai';
    return (
      <div key={seat} className="space-y-1.5 border-t border-white/10 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`seat-name-${seat}`}
            className="text-xs font-medium text-[#D8C7AE]"
          >
            {SEAT_SIDE_LABELS[seat]} બાજુ
          </label>
          <div className="inline-flex rounded-md bg-black/40 p-0.5 border border-white/10">
            <button
              type="button"
              onClick={() => toggleSeatController(seat, 'human')}
              className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                !isBot ? 'bg-[#F4E9D8] text-[#1A120D]' : 'text-[#D8C7AE] hover:text-white'
              }`}
            >
              <User className="h-3 w-3" />
              માનવ
            </button>
            <button
              type="button"
              onClick={() => toggleSeatController(seat, 'ai')}
              className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                isBot ? 'bg-[#C99A45] text-[#1A120D]' : 'text-[#D8C7AE] hover:text-white'
              }`}
            >
              <Bot className="h-3 w-3" />
              બોટ
            </button>
          </div>
        </div>
        <input
          id={`seat-name-${seat}`}
          type="text"
          maxLength={14}
          value={draft.playerNames[seat]}
          onChange={(e) => updatePlayerName(seat, e.target.value)}
          placeholder={DEFAULT_TEAM_CONFIG.playerNames[seat]}
          className="w-full rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm text-[#FAF0DC] placeholder:text-[#D8C7AE]/40 focus:border-[#C99A45] focus:outline-none"
        />
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-setup-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="carrom-enter max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#C99A45]/40 bg-[#1D1511] p-5 text-[#F4E9D8] shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#C99A45]/20 pb-3">
          <div>
            <h2 id="team-setup-title" className="font-display text-2xl font-bold text-[#FAF0DC] sm:text-3xl">
              ટીમ બનાવો
            </h2>
            <p className="mt-0.5 text-xs text-[#D8C7AE]/80">
              ટીમ અને ખેલાડીઓના નામ લખો અથવા કોઈ પણ જગ્યાએ કમ્પ્યુટર બોટ ઉમેરો
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="બંધ કરો"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#D8C7AE] hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Two Team Columns */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Team 1 (White) */}
          <div className="rounded-lg border border-[#FAF0DC]/20 bg-black/25 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-4 w-4 rounded-full border border-[#9F8052] shrink-0"
                style={{
                  background: 'radial-gradient(circle at 35% 32%, #FAF0DC 0%, #E3CFA9 70%, #B99C6B 100%)',
                }}
                aria-hidden="true"
              />
              <span className="text-sm font-semibold text-[#FAF0DC]">સફેદ ટીમ</span>
            </div>
            <div>
              <label htmlFor="team-name-0" className="mb-1 block text-xs text-[#D8C7AE]/80">
                ટીમનું નામ
              </label>
              <input
                id="team-name-0"
                type="text"
                maxLength={18}
                value={draft.teamNames[0]}
                onChange={(e) => updateTeamName(0, e.target.value)}
                placeholder="ટીમ ૧"
                className="w-full rounded-lg border border-[#C99A45]/35 bg-[#261B15] px-3 py-2 text-sm font-semibold text-[#FAF0DC] placeholder:text-[#D8C7AE]/40 focus:border-[#E5BD72] focus:outline-none"
              />
            </div>
            {renderSeatEditor(0)}
            {renderSeatEditor(2)}
          </div>

          {/* Team 2 (Black) */}
          <div className="rounded-lg border border-[#C99A45]/20 bg-black/25 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-4 w-4 rounded-full border border-[#0B0908] shrink-0"
                style={{
                  background: 'radial-gradient(circle at 35% 32%, #5A534C 0%, #24211E 70%, #110F0D 100%)',
                }}
                aria-hidden="true"
              />
              <span className="text-sm font-semibold text-[#FAF0DC]">કાળી ટીમ</span>
            </div>
            <div>
              <label htmlFor="team-name-1" className="mb-1 block text-xs text-[#D8C7AE]/80">
                ટીમનું નામ
              </label>
              <input
                id="team-name-1"
                type="text"
                maxLength={18}
                value={draft.teamNames[1]}
                onChange={(e) => updateTeamName(1, e.target.value)}
                placeholder="ટીમ ૨"
                className="w-full rounded-lg border border-[#C99A45]/35 bg-[#261B15] px-3 py-2 text-sm font-semibold text-[#FAF0DC] placeholder:text-[#D8C7AE]/40 focus:border-[#E5BD72] focus:outline-none"
              />
            </div>
            {renderSeatEditor(1)}
            {renderSeatEditor(3)}
          </div>
        </div>

        {/* Utility row: Swap Partners & Reset */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSwapPartners}
              className="flex items-center gap-1.5 rounded-lg border border-[#C99A45]/30 bg-white/5 px-3 py-2 text-xs font-medium text-[#E7D8C2] hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-[#E5BD72]" />
              જોડી બદલો
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-[#D8C7AE] hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              મૂળ નામ
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-[#D8C7AE] hover:bg-white/5 hover:text-white transition-colors whitespace-nowrap"
            >
              રદ કરો
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#C23B2B] px-5 py-2 text-sm font-semibold text-[#FFF8EB] hover:bg-[#D14534] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E5BD72]"
            >
              ટીમ સાચવો
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
