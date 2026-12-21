"use client";

import Link from "next/link";
import { useInProgressMatches } from "../../persistence/hooks";
import { useGameSession } from "../../state/useGameSession";
import { Banner, Panel, SectionTitle } from "../ui";
import GameView from "./GameView";

export default function PlayScreen({ matchId }: { matchId: string | null }) {
  return <PlayScreenInner key={matchId ?? "no-match"} matchId={matchId} />;
}

function PlayScreenInner({ matchId }: { matchId: string | null }) {
  const session = useGameSession(matchId);
  const inProgress = useInProgressMatches();

  if (!matchId) {
    return (
      <div className="ok-root flex flex-col gap-4">
        <Panel>
          <SectionTitle>Resume a Campaign</SectionTitle>
          <p className="mt-2 text-xs leading-5 text-[var(--ok-text-dim)]">
            No match id was supplied. Choose an in-progress campaign below or
            start a new skirmish.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/play-store/octagon-kingdoms/new"
              className="ok-btn ok-btn-primary"
            >
              New Skirmish
            </Link>
            <Link href="/play-store/octagon-kingdoms/saved" className="ok-btn">
              Saved Games
            </Link>
          </div>
        </Panel>
        <section className="flex flex-col gap-2">
          <SectionTitle>In-Progress Matches</SectionTitle>
          {inProgress.length === 0 ? (
            <Panel>
              <p className="text-xs text-[var(--ok-text-dim)]">
                No campaigns are in progress yet.
              </p>
            </Panel>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {inProgress.map((match) => (
                <li key={match.id} className="ok-panel p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--ok-text)]">
                        {match.name}
                      </p>
                      <p className="text-[11px] text-[var(--ok-text-dim)]">
                        {match.initialState.setup.map.name} ·{" "}
                        {match.initialState.setup.victory.mode.replace("-", " ")}
                      </p>
                      <p className="text-[10px] text-[var(--ok-text-dim)]">
                        Updated{" "}
                        {new Date(match.updatedAt).toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                    </div>
                    <Link
                      href={`/play-store/octagon-kingdoms/play?match=${encodeURIComponent(match.id)}`}
                      className="ok-btn ok-btn-primary shrink-0"
                    >
                      Resume
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    );
  }

  if (session.loading) {
    return (
      <div className="ok-root">
        <Panel>
          <p className="text-sm text-[var(--ok-text-dim)]" role="status">
            Loading campaign…
          </p>
        </Panel>
      </div>
    );
  }

  if (session.error) {
    return (
      <div className="ok-root flex flex-col gap-4">
        <Banner
          kind="error"
          role="alert"
          action={
            <Link href="/play-store/octagon-kingdoms/saved" className="ok-btn">
              Saved Games
            </Link>
          }
        >
          {session.error}
        </Banner>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/play-store/octagon-kingdoms/new"
            className="ok-btn ok-btn-primary"
          >
            New Skirmish
          </Link>
          <Link href="/play-store/octagon-kingdoms" className="ok-btn">
            Back to Hub
          </Link>
        </div>
      </div>
    );
  }

  if (!session.state) {
    return (
      <div className="ok-root">
        <Panel>
          <p className="text-sm text-[var(--ok-text-dim)]">
            This match has no active state to load.
          </p>
        </Panel>
      </div>
    );
  }

  return <GameView session={session} />;
}
