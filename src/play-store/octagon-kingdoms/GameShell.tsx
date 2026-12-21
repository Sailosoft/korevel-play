"use client";

import { useEffect } from "react";
import Link from "next/link";
import "./octagon.css";
import FactionUnitEditor from "./components/editors/FactionUnitEditor";
import MapEditor from "./components/editors/MapEditor";
import PlayScreen from "./components/game/PlayScreen";
import Hub from "./components/library/Hub";
import MatchHistory from "./components/library/MatchHistory";
import ReplayViewer from "./components/library/ReplayViewer";
import SavedGames from "./components/library/SavedGames";
import SkirmishSetup from "./components/setup/SkirmishSetup";
import { Banner } from "./components/ui";
import MedievalBackdrop from "./components/ui/MedievalBackdrop";
import { useStorageFailure } from "./persistence/hooks";
import { probeStorage } from "./persistence/repository";

export type OctagonKingdomsScreen =
  | "hub"
  | "new"
  | "play"
  | "world-editor"
  | "factions"
  | "saved"
  | "replays"
  | "replay";

const SCREEN_LABELS: Record<OctagonKingdomsScreen, string> = {
  hub: "Hub",
  new: "New Skirmish",
  play: "Play",
  "world-editor": "World Editor",
  factions: "Factions",
  saved: "Saved Games",
  replays: "Replays",
  replay: "Replay",
};

function Breadcrumbs({ screen }: { screen: OctagonKingdomsScreen }) {
  return (
    <nav className="ok-breadcrumb" aria-label="Breadcrumb">
      <span className="ok-crumb-sep">◆</span>
      <Link href="/">Home</Link>
      <span className="ok-crumb-sep">›</span>
      <Link href="/play-store">Play Store</Link>
      <span className="ok-crumb-sep">›</span>
      {screen === "hub" ? (
        <span className="ok-crumb-current">Octagon Kingdoms</span>
      ) : (
        <Link href="/play-store/octagon-kingdoms">Octagon Kingdoms</Link>
      )}
      {screen !== "hub" ? (
        <>
          <span className="ok-crumb-sep">›</span>
          <span className="ok-crumb-current">{SCREEN_LABELS[screen]}</span>
        </>
      ) : null}
    </nav>
  );
}

export default function GameShell({
  screen,
  id,
}: {
  screen: OctagonKingdomsScreen;
  id?: string;
}) {
  const storageFailure = useStorageFailure();

  useEffect(() => {
    void probeStorage();
  }, []);

  return (
    <div className="ok-page">
      <MedievalBackdrop />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-3 py-6 sm:px-6 sm:py-9">
        <Breadcrumbs screen={screen} />
        {storageFailure ? (
          <Banner kind="warning">{storageFailure}</Banner>
        ) : null}
        {screen === "hub" ? <Hub /> : null}
        {screen === "new" ? <SkirmishSetup /> : null}
        {screen === "play" ? <PlayScreen matchId={id ?? null} /> : null}
        {screen === "world-editor" ? <MapEditor /> : null}
        {screen === "factions" ? <FactionUnitEditor /> : null}
        {screen === "saved" ? <SavedGames /> : null}
        {screen === "replays" ? <MatchHistory /> : null}
        {screen === "replay" ? (
          id ? (
            <ReplayViewer id={id} />
          ) : (
            <Banner kind="error" role="alert">
              No replay id was supplied.
            </Banner>
          )
        ) : null}
      </main>
    </div>
  );
}
