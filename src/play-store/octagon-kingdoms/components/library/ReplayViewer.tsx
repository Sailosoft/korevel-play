"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  applyCommand,
  buildMatchSummary,
  getTeamName,
} from "../../engine/rules";
import { stateHash, validateGameState } from "../../engine/codec";
import { caravansAt, cityAt, unitAt } from "../../engine/movement";
import type { GameState, MatchSummary } from "../../engine/types";
import { getMatch } from "../../persistence/repository";
import Board from "../board/Board";
import { Banner, Button, Panel, SectionTitle } from "../ui";
import BattleLog from "../game/BattleLog";
import CaravanPanel from "../game/CaravanPanel";
import CityPanel from "../game/CityPanel";
import UnitPanel from "../game/UnitPanel";
import { CrownIcon } from "../ui/icons";

const SPEED_OPTIONS = [
  { label: "0.5×", ms: 2000 },
  { label: "1×", ms: 1000 },
  { label: "2×", ms: 500 },
  { label: "4×", ms: 250 },
];

interface ReplayData {
  matchName: string;
  states: GameState[];
  summary: MatchSummary;
}

export default function ReplayViewer({ id }: { id: string }) {
  return <ReplayViewerInner key={id} id={id} />;
}

function ReplayViewerInner({ id }: { id: string }) {
  const [result, setResult] = useState<ReplayData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1000);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [selectedCaravanId, setSelectedCaravanId] = useState<string | null>(null);
  const [hoverTile, setHoverTile] = useState<{ x: number; y: number } | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const match = await getMatch(id);
        if (cancelled) return;
        if (!match) {
          setLoadError("Replay not found. It may have been deleted.");
          return;
        }
        if (match.status !== "completed") {
          setLoadError(
            "Only completed matches are available in the replay library. Resume in-progress campaigns from Saved Games.",
          );
          return;
        }
        const initialCheck = validateGameState(match.initialState);
        if (!initialCheck.ok) {
          setLoadError(initialCheck.error);
          return;
        }
        const initial = initialCheck.state;
        const built: GameState[] = [initial];
        let current = initial;
        const commands = Array.isArray(match.commands) ? match.commands : [];
        for (let i = 0; i < commands.length; i += 1) {
          const command = commands[i];
          const applied = applyCommand(current, command);
          if (!applied.ok) {
            if (cancelled) return;
            setLoadError(
              `Replay command ${i + 1} (${command.type}) was rejected: ${applied.error}`,
            );
            return;
          }
          current = applied.state;
          built.push(current);
        }
        if (cancelled) return;
        if (match.stateHash && stateHash(current) !== match.stateHash) {
          setLoadError(
            "Replay verification failed: the reconstructed final state does not match the stored completion record.",
          );
          return;
        }
        setResult({
          matchName: match.name,
          states: built,
          summary: match.summary ?? buildMatchSummary(current),
        });
      } catch (error) {
        if (cancelled) return;
        setLoadError(
          error instanceof Error
            ? `Could not load replay: ${error.message}`
            : "Could not load replay.",
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const states = result?.states ?? [];
  const maxStep = Math.max(0, states.length - 1);
  const viewState =
    states.length > 0 ? states[Math.min(step, maxStep)] : null;

  useEffect(() => {
    if (!playing || !viewState) return;
    if (step >= maxStep) return;
    const timer = window.setTimeout(() => {
      setStep((prev) => Math.min(maxStep, prev + 1));
      if (step + 1 >= maxStep) {
        setPlaying(false);
      }
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [playing, step, maxStep, speedMs, viewState]);

  const selectedUnit =
    viewState?.units.find((unit) => unit.id === selectedUnitId) ?? null;
  const selectedCity =
    viewState?.cities.find((city) => city.id === selectedCityId) ?? null;
  const selectedCaravan =
    viewState?.caravans.find((caravan) => caravan.id === selectedCaravanId) ??
    null;

  const selectedTile = useMemo(() => {
    if (selectedCity) return { x: selectedCity.x, y: selectedCity.y };
    if (selectedUnit) return { x: selectedUnit.x, y: selectedUnit.y };
    if (selectedCaravan) return { x: selectedCaravan.x, y: selectedCaravan.y };
    return null;
  }, [selectedCity, selectedUnit, selectedCaravan]);

  const clearSelection = () => {
    setSelectedUnitId(null);
    setSelectedCityId(null);
    setSelectedCaravanId(null);
  };

  if (!result && !loadError) {
    return (
      <div className="ok-root">
        <Panel>
          <p className="text-sm text-[var(--ok-text-dim)]" role="status">
            Loading replay…
          </p>
        </Panel>
      </div>
    );
  }

  if (loadError || !result || !viewState) {
    return (
      <div className="ok-root flex flex-col gap-4">
        <Banner
          kind="error"
          role="alert"
          action={
            <Link
              href="/play-store/octagon-kingdoms/replays"
              className="ok-btn"
            >
              Back to Replays
            </Link>
          }
        >
          {loadError ?? "Replay could not be loaded."}
        </Banner>
      </div>
    );
  }

  const activeFaction = viewState.activeFactionId
    ? viewState.setup.factions[viewState.activeFactionId]
    : undefined;
  const activeTeamId = viewState.activeFactionId
    ? (viewState.factions[viewState.activeFactionId]?.teamId ?? null)
    : null;
  const summary = result.summary;

  return (
    <div className="ok-root flex flex-col gap-4">
      <div className="ok-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <h1 className="ok-title truncate text-xl font-bold">
            {result.matchName} — Replay
          </h1>
          <p className="text-[11px] text-[var(--ok-text-dim)]">
            {viewState.setup.map.name} ·{" "}
            {viewState.setup.victory.mode.replace("-", " ")} ·{" "}
            {summary.outcome === "draw" || !summary.winnerTeamName ? (
              "Draw"
            ) : (
              <span className="inline-flex items-center gap-1 align-middle text-[var(--ok-gold-bright)]">
                <CrownIcon size={12} /> {summary.winnerTeamName} won in{" "}
                {summary.rounds} round{summary.rounds === 1 ? "" : "s"}
              </span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/play-store/octagon-kingdoms/replays" className="ok-btn">
            Back to Replays
          </Link>
          <Link
            href="/play-store/octagon-kingdoms/new"
            className="ok-btn ok-btn-primary"
          >
            New Skirmish
          </Link>
        </div>
      </div>

      <Panel className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => {
              setPlaying(false);
              setStep(0);
            }}
            disabled={step === 0}
            aria-label="First step"
          >
            |&lt;
          </Button>
          <Button
            onClick={() => {
              setPlaying(false);
              setStep((prev) => Math.max(0, prev - 1));
            }}
            disabled={step === 0}
            aria-label="Step back"
          >
            &lt;
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              if (playing) {
                setPlaying(false);
                return;
              }
              if (step >= maxStep) setStep(0);
              setPlaying(true);
            }}
            disabled={maxStep === 0}
            aria-label={playing ? "Pause replay" : "Play replay"}
          >
            {playing ? "Pause" : "Play"}
          </Button>
          <Button
            onClick={() => {
              setPlaying(false);
              setStep((prev) => Math.min(maxStep, prev + 1));
            }}
            disabled={step >= maxStep}
            aria-label="Step forward"
          >
            &gt;
          </Button>
          <Button
            onClick={() => {
              setPlaying(false);
              setStep(maxStep);
            }}
            disabled={step >= maxStep}
            aria-label="Last step"
          >
            &gt;|
          </Button>
          <label className="ml-auto flex items-center gap-2 text-[11px] text-[var(--ok-text-dim)]">
            Speed
            <select
              className="ok-select w-20 py-1"
              value={speedMs}
              onChange={(event) => setSpeedMs(Number(event.target.value))}
            >
              {SPEED_OPTIONS.map((option) => (
                <option key={option.ms} value={option.ms}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="range"
            className="min-w-40 flex-1"
            min={0}
            max={maxStep}
            value={step}
            onChange={(event) => {
              setPlaying(false);
              setStep(Number(event.target.value));
            }}
            aria-label="Replay timeline"
          />
          <span className="font-mono text-[11px] text-[var(--ok-text-dim)]">
            Step {step} / {maxStep}
          </span>
        </div>
        <p className="text-[11px] text-[var(--ok-text-dim)]" role="status">
          {viewState.status === "finished"
            ? "Match complete"
            : activeFaction
              ? `Round ${viewState.round} · ${activeFaction.name} (${getTeamName(viewState, activeTeamId)}) to act`
              : `Round ${viewState.round}`}
          {" · "}
          Click a unit, city, or caravan to inspect this step.
        </p>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex flex-col gap-3">
          <Board
            state={viewState}
            selectedTile={selectedTile}
            hoverTile={hoverTile}
            selectedUnitId={selectedUnit?.id ?? null}
            selectedCaravanId={selectedCaravan?.id ?? null}
            onTileHover={setHoverTile}
            onTileClick={(x, y) => {
              const city = cityAt(viewState, x, y);
              if (city) {
                clearSelection();
                setSelectedCityId(city.id);
                return;
              }
              const unit = unitAt(viewState, x, y);
              if (unit) {
                clearSelection();
                setSelectedUnitId(unit.id);
                return;
              }
              const caravans = caravansAt(viewState, x, y);
              if (caravans.length > 0) {
                clearSelection();
                setSelectedCaravanId(caravans[0].id);
                return;
              }
              clearSelection();
            }}
            onUnitClick={(unitId) => {
              clearSelection();
              setSelectedUnitId(unitId);
            }}
            onCityClick={(cityId) => {
              clearSelection();
              setSelectedCityId(cityId);
            }}
            onCaravanClick={(caravanId) => {
              clearSelection();
              setSelectedCaravanId(caravanId);
            }}
          />
          <p className="text-[11px] text-[var(--ok-text-dim)]">
            Read-only replay. Pan/zoom the board, scrub the timeline, and
            inspect any step. The battle log shows the state up to the selected
            step.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          {selectedUnit ? (
            <UnitPanel
              state={viewState}
              unit={selectedUnit}
              canCommand={false}
              onWait={() => {}}
              onClear={clearSelection}
              readOnly
            />
          ) : null}
          {selectedCity ? (
            <CityPanel
              key={selectedCity.id}
              state={viewState}
              cityId={selectedCity.id}
              canAct={false}
              onRecruit={() => {}}
              onDispatch={() => {}}
              onClear={clearSelection}
              readOnly
            />
          ) : null}
          {selectedCaravan ? (
            <CaravanPanel
              state={viewState}
              caravanId={selectedCaravan.id}
              onSelectCaravan={(caravanId) => {
                clearSelection();
                setSelectedCaravanId(caravanId);
              }}
              onClear={clearSelection}
            />
          ) : null}
          {!selectedUnit && !selectedCity && !selectedCaravan ? (
            <Panel>
              <SectionTitle>Inspect</SectionTitle>
              <p className="mt-2 text-xs leading-5 text-[var(--ok-text-dim)]">
                Select a unit, city, or caravan on the board to inspect its
                state at this step. Use the timeline controls above to step
                through every recorded command and dice result.
              </p>
            </Panel>
          ) : null}
          <BattleLog state={viewState} />
        </div>
      </div>
    </div>
  );
}
