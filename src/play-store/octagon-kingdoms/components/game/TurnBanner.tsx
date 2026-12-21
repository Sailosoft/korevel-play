"use client";

import type { GameState } from "../../engine/types";
import { getTeamName } from "../../engine/rules";
import { Button } from "../ui";
import { Emblem } from "../ui/icons";

function ModeProgress({ state }: { state: GameState }) {
  const mode = state.setup.victory.mode;
  if (mode === "city-target") {
    const target = state.setup.victory.targetCityCount ?? 0;
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="ok-chip">City Target {target}</span>
        {state.setup.teams.map((team) => {
          const cities = state.cities.filter((city) => {
            if (!city.ownerFactionId) return false;
            const faction = state.factions[city.ownerFactionId];
            return faction && faction.teamId === team.id && !faction.eliminated;
          }).length;
          return (
            <span key={team.id} className="ok-chip">
              {team.name}: {cities}/{target}
            </span>
          );
        })}
      </div>
    );
  }
  if (mode === "priority-city") {
    const capitals = state.cities.filter((c) => c.priorityFactionId !== null);
    const standing = capitals.filter(
      (c) => c.ownerFactionId === c.priorityFactionId,
    ).length;
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="ok-chip">Priority City</span>
        <span className="ok-chip">
          Capitals standing: {standing}/{capitals.length}
        </span>
      </div>
    );
  }
  const livingFactions = Object.values(state.factions).filter((f) => !f.eliminated);
  const livingTeams = new Set(livingFactions.map((f) => f.teamId));
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="ok-chip">Annihilation</span>
      <span className="ok-chip">Teams standing: {livingTeams.size}</span>
      <span className="ok-chip">Factions: {livingFactions.length}</span>
    </div>
  );
}

export default function TurnBanner({
  state,
  matchName,
  aiThinking,
  onSave,
  onMenu,
}: {
  state: GameState;
  matchName: string;
  aiThinking: boolean;
  onSave: () => void;
  onMenu: () => void;
}) {
  const activeId = state.activeFactionId;
  const active = activeId ? state.setup.factions[activeId] : undefined;
  const slot = state.setup.slots.find((s) => s.factionId === activeId);
  const teamId = activeId ? (state.factions[activeId]?.teamId ?? null) : null;
  const controllerLabel =
    slot?.controller === "ai" ? "AI" : slot?.controller === "human" ? "Human" : "";

  return (
    <header className="ok-panel ok-turn-banner flex flex-wrap items-center justify-between gap-4 px-4 py-4">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {active ? (
          <div
            className="ok-faction-crest"
            style={{ borderColor: active.accent }}
            title={`${active.name} is acting`}
          >
            <Emblem
              emblem={active.emblem}
              color={active.color}
              accent={active.accent}
              size={34}
            />
          </div>
        ) : null}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[9px] font-bold uppercase tracking-[0.24em] text-[var(--ok-gold-dim)]">
              Octagon Kingdoms
            </span>
            <span className="ok-round-plaque">Round {state.round}</span>
          </div>
          <h1 className="ok-title truncate text-lg font-bold sm:text-xl">
            {matchName || state.setup.map.name}
          </h1>
          <p className="text-[11px] text-[var(--ok-text-dim)]">
            {state.setup.map.name}
            {active && activeId ? (
              <>
                {" · "}
                <span
                  className="font-semibold"
                  style={{ color: active.accent }}
                >
                  {active.name}
                </span>
                {" — "}
                {getTeamName(state, teamId)} · {controllerLabel}
                {controllerLabel === "AI" && aiThinking ? (
                  <span className="ok-thinking ml-1 text-[var(--ok-gold-bright)]">
                    thinking…
                  </span>
                ) : null}
              </>
            ) : (
              " · War concluded"
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <ModeProgress state={state} />
        <div className="hidden h-8 w-px bg-[var(--ok-border)] sm:block" />
        <div className="flex gap-1.5">
          <Button onClick={onSave} disabled={state.status !== "active"}>
            Save
          </Button>
          <Button onClick={onMenu}>Menu</Button>
        </div>
      </div>
    </header>
  );
}
