"use client";

import { buildMatchSummary } from "../../engine/rules";
import type { GameState } from "../../engine/types";
import { Button } from "../ui";
import { CrownIcon } from "../ui/icons";

export interface GameOverOverlayProps {
  state: GameState;
  canWatchReplay: boolean;
  onWatchReplay: () => void;
  onNewSkirmish: () => void;
  onBackToHub: () => void;
}

export default function GameOverOverlay({
  state,
  canWatchReplay,
  onWatchReplay,
  onNewSkirmish,
  onBackToHub,
}: GameOverOverlayProps) {
  if (state.status !== "finished") return null;
  const summary = buildMatchSummary(state);
  const draw = summary.outcome === "draw";
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={draw ? "Match ended in a draw" : "Match complete"}
    >
      <div className="ok-panel ok-scroll max-h-[92vh] w-full max-w-2xl overflow-y-auto p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="ok-hero-medallion" style={{ width: 64, height: 64 }}>
            <CrownIcon size={32} />
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-[var(--ok-gold-dim)]">
              Chronicle Complete
            </p>
            <h2 className="ok-title text-2xl font-bold">
              {draw
                ? "The Realm Falls into Ruin"
                : `${summary.winnerTeamName ?? "The victors"} Triumph!`}
            </h2>
            <p className="text-xs text-[var(--ok-text-dim)]">
              {summary.mapName} · {summary.mode.replace("-", " ")} · {summary.rounds}{" "}
              round{summary.rounds === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        <div className="ok-divider my-4" />

        <div className="grid gap-3 sm:grid-cols-2">
          {summary.factions.map((faction) => (
            <div
              key={faction.factionId}
              className="rounded border border-[var(--ok-border)] bg-black/25 p-3 text-xs"
              style={{ borderLeft: `4px solid ${faction.color}` }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--ok-text)]">
                  {faction.name}
                </span>
                <span className="ok-chip">{faction.teamName}</span>
              </div>
              <p className="mt-1 text-[11px] text-[var(--ok-text-dim)]">
                {faction.eliminated
                  ? "Eliminated"
                  : `${faction.units} unit${faction.units === 1 ? "" : "s"} standing`}{" "}
                · {faction.cities} cit{faction.cities === 1 ? "y" : "ies"} held
              </p>
              <p className="mt-1 text-[11px] text-[var(--ok-text-dim)]">
                Captured {faction.citiesCaptured} · Lost {faction.unitsLost} unit
                {faction.unitsLost === 1 ? "" : "s"} · Plundered{" "}
                {faction.goldPlundered} gold
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {canWatchReplay ? (
            <Button variant="primary" onClick={onWatchReplay}>
              Watch Replay
            </Button>
          ) : null}
          <Button onClick={onNewSkirmish}>New Skirmish</Button>
          <Button variant="ghost" onClick={onBackToHub}>
            Back to Hub
          </Button>
        </div>
      </div>
    </div>
  );
}
