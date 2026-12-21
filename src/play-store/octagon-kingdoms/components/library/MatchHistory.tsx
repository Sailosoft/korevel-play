"use client";

import Link from "next/link";
import { useCompletedMatches } from "../../persistence/hooks";
import { PageHeader, Panel, SectionTitle } from "../ui";
import { CrownIcon } from "../ui/icons";

export default function MatchHistory() {
  const matches = useCompletedMatches();

  return (
    <div className="ok-root flex flex-col gap-4">
      <PageHeader
        eyebrow="Songs of Old Battles"
        title="Replays"
        description="Completed matches are stored as their initial snapshot plus ordered commands. Replays re-apply every command deterministically."
        actions={
          <>
            <Link
              href="/play-store/octagon-kingdoms/new"
              className="ok-btn ok-btn-primary"
            >
              New Skirmish
            </Link>
            <Link href="/play-store/octagon-kingdoms" className="ok-btn">
              Back to Hub
            </Link>
          </>
        }
      />

      {matches.length === 0 ? (
        <Panel>
          <SectionTitle>No Completed Matches</SectionTitle>
          <p className="mt-2 text-xs leading-5 text-[var(--ok-text-dim)]">
            Finish a skirmish and it will appear here as a watchable replay.
          </p>
        </Panel>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {matches.map((match) => {
            const summary = match.summary;
            const mapName =
              summary?.mapName ?? match.initialState.setup.map.name;
            const mode = summary?.mode ?? match.initialState.setup.victory.mode;
            return (
              <li key={match.id} className="ok-panel p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-sm font-bold text-[var(--ok-text)]">
                      {match.name}
                    </h2>
                    <p className="text-[11px] text-[var(--ok-text-dim)]">
                      {mapName} · {mode.replace("-", " ")} ·{" "}
                      {summary?.rounds ?? 1} round
                      {summary?.rounds === 1 ? "" : "s"}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ok-gold-bright)]">
                      {summary?.outcome === "draw" || !summary?.winnerTeamName ? (
                        "Draw — no victor"
                      ) : (
                        <>
                          <CrownIcon size={13} /> {summary.winnerTeamName} won
                        </>
                      )}
                    </p>
                    <p className="mt-1 text-[10px] text-[var(--ok-text-dim)]">
                      {match.commands.length} commands recorded · completed{" "}
                      {new Date(match.updatedAt).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                    {summary ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {summary.factions.map((faction) => (
                          <span
                            key={faction.factionId}
                            className="ok-chip"
                            style={{
                              borderColor: faction.color,
                              color: faction.color,
                            }}
                            title={`${faction.name}: ${faction.cities} cities, ${faction.units} units, captured ${faction.citiesCaptured}`}
                          >
                            {faction.name} · {faction.cities} cities
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <Link
                    href={`/play-store/octagon-kingdoms/replays/${encodeURIComponent(match.id)}`}
                    className="ok-btn ok-btn-primary shrink-0"
                  >
                    Watch Replay
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
