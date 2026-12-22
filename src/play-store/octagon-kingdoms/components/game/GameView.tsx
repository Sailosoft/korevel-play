"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getAttackPreview,
  getAttackableTargets,
  getPath,
  getReachableTiles,
  isFriendlyFaction,
} from "../../engine/rules";
import { caravansAt, cityAt, unitAt } from "../../engine/movement";
import type { AttackTarget, Coord } from "../../engine/types";
import type { GameSession } from "../../state/useGameSession";
import Board from "../board/Board";
import { Banner, Button, Modal, Panel, SectionTitle } from "../ui";
import { CartIcon, CoinIcon } from "../ui/icons";
import AttackPreview from "./AttackPreview";
import BattleLog from "./BattleLog";
import CaravanPanel from "./CaravanPanel";
import CityPanel from "./CityPanel";
import GameOverOverlay from "./GameOverOverlay";
import TurnBanner from "./TurnBanner";
import UnitPanel from "./UnitPanel";

interface SelectionState {
  turnKey: string;
  unitId: string | null;
  cityId: string | null;
  caravanId: string | null;
  pendingAttack: AttackTarget | null;
}

export default function GameView({ session }: { session: GameSession }) {
  const router = useRouter();
  const state = session.state;

  const [selection, setSelection] = useState<SelectionState | null>(null);
  const [hoverTile, setHoverTile] = useState<Coord | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const activeFactionId = state?.activeFactionId ?? null;
  const turnKey = state
    ? `${state.round}:${state.turnIndex}:${state.activeFactionId ?? "none"}`
    : "none";

  const rawSelection =
    selection && selection.turnKey === turnKey ? selection : null;
  const selectedUnit =
    state?.units.find((unit) => unit.id === rawSelection?.unitId) ?? null;
  const selectedCity =
    state?.cities.find((city) => city.id === rawSelection?.cityId) ?? null;
  const selectedCaravan =
    state?.caravans.find((caravan) => caravan.id === rawSelection?.caravanId) ??
    null;
  const selectedUnitId = selectedUnit?.id ?? null;
  const selectedCaravanId = selectedCaravan?.id ?? null;

  const activeSlot = state?.setup.slots.find(
    (slot) => slot.factionId === activeFactionId,
  );
  const canActHuman = Boolean(
    state &&
      state.status === "active" &&
      activeSlot?.controller === "human" &&
      activeFactionId,
  );
  const canCommandSelectedUnit = Boolean(
    state &&
      canActHuman &&
      selectedUnit &&
      selectedUnit.factionId === activeFactionId,
  );

  const reachableTiles = useMemo(() => {
    if (!state || !selectedUnit || !canCommandSelectedUnit) return [];
    if (selectedUnit.hasMoved) return [];
    return getReachableTiles(state, selectedUnit.id);
  }, [state, selectedUnit, canCommandSelectedUnit]);

  const attackableTargets = useMemo(() => {
    if (!state || !selectedUnit || !canCommandSelectedUnit) return [];
    if (selectedUnit.hasActed) return [];
    return getAttackableTargets(state, selectedUnit.id);
  }, [state, selectedUnit, canCommandSelectedUnit]);

  const pendingAttack = useMemo(() => {
    const candidate = rawSelection?.pendingAttack ?? null;
    if (!candidate || !selectedUnit) return null;
    const available = attackableTargets.some(
      (target) =>
        target.target.kind === candidate.kind && target.target.id === candidate.id,
    );
    return available ? candidate : null;
  }, [rawSelection, selectedUnit, attackableTargets]);

  const path = useMemo(() => {
    if (
      !state ||
      !selectedUnit ||
      !canCommandSelectedUnit ||
      !hoverTile ||
      selectedUnit.hasMoved
    ) {
      return null;
    }
    if (
      !reachableTiles.some(
        (tile) => tile.x === hoverTile.x && tile.y === hoverTile.y,
      )
    ) {
      return null;
    }
    return getPath(state, selectedUnit.id, hoverTile);
  }, [state, selectedUnit, canCommandSelectedUnit, hoverTile, reachableTiles]);

  const pendingPreview = useMemo(() => {
    if (!state || !selectedUnit || !pendingAttack) return null;
    return getAttackPreview(state, selectedUnit.id, pendingAttack);
  }, [state, selectedUnit, pendingAttack]);

  const updateSelection = useCallback(
    (
      patch: Partial<
        Pick<SelectionState, "unitId" | "cityId" | "caravanId" | "pendingAttack">
      >,
    ) => {
      setSelection((prev) => {
        const base: SelectionState =
          prev && prev.turnKey === turnKey
            ? prev
            : {
                turnKey,
                unitId: null,
                cityId: null,
                caravanId: null,
                pendingAttack: null,
              };
        return { ...base, ...patch, turnKey };
      });
    },
    [turnKey],
  );

  const clearSelection = useCallback(() => {
    updateSelection({
      unitId: null,
      cityId: null,
      caravanId: null,
      pendingAttack: null,
    });
  }, [updateSelection]);

  const selectUnit = useCallback(
    (unitId: string) => {
      updateSelection({
        unitId,
        cityId: null,
        caravanId: null,
        pendingAttack: null,
      });
    },
    [updateSelection],
  );

  const selectCity = useCallback(
    (cityId: string) => {
      updateSelection({
        cityId,
        unitId: null,
        caravanId: null,
        pendingAttack: null,
      });
    },
    [updateSelection],
  );

  const selectCaravan = useCallback(
    (caravanId: string) => {
      updateSelection({
        caravanId,
        unitId: null,
        cityId: null,
        pendingAttack: null,
      });
    },
    [updateSelection],
  );

  const tryAttackTargetAt = useCallback(
    (x: number, y: number): boolean => {
      const targetAtTile = attackableTargets.find(
        (target) => target.x === x && target.y === y,
      );
      if (targetAtTile) {
        updateSelection({ pendingAttack: targetAtTile.target });
        return true;
      }
      return false;
    },
    [attackableTargets, updateSelection],
  );

  const handleTileClick = useCallback(
    (x: number, y: number) => {
      if (!state) return;
      if (canCommandSelectedUnit && selectedUnit) {
        if (tryAttackTargetAt(x, y)) return;
        const reachable = reachableTiles.find(
          (tile) => tile.x === x && tile.y === y,
        );
        if (reachable) {
          const result = session.sendCommand({
            type: "move",
            factionId: activeFactionId!,
            unitId: selectedUnit.id,
            to: { x, y },
          });
          if (result.ok) {
            updateSelection({ pendingAttack: null });
            setHoverTile(null);
          }
          return;
        }
        clearSelection();
        return;
      }
      const city = cityAt(state, x, y);
      if (city) {
        selectCity(city.id);
        return;
      }
      const unit = unitAt(state, x, y);
      if (unit) {
        selectUnit(unit.id);
        return;
      }
      const caravans = caravansAt(state, x, y);
      if (caravans.length > 0) {
        const friendly = caravans.find((caravan) =>
          activeFactionId
            ? isFriendlyFaction(state, activeFactionId, caravan.factionId)
            : true,
        );
        if (friendly) selectCaravan(friendly.id);
        return;
      }
      clearSelection();
    },
    [
      state,
      canCommandSelectedUnit,
      selectedUnit,
      tryAttackTargetAt,
      reachableTiles,
      session,
      activeFactionId,
      clearSelection,
      selectCity,
      selectUnit,
      selectCaravan,
      updateSelection,
    ],
  );

  const handleUnitClick = useCallback(
    (unitId: string) => {
      if (!state) return;
      const unit = state.units.find((u) => u.id === unitId);
      if (!unit) return;
      if (selectedUnit && canCommandSelectedUnit && selectedUnit.id !== unitId) {
        const attackable = attackableTargets.find(
          (target) =>
            target.target.kind === "unit" && target.target.id === unitId,
        );
        if (attackable) {
          updateSelection({ pendingAttack: attackable.target });
          return;
        }
      }
      if (canActHuman && unit.factionId === activeFactionId) {
        selectUnit(unitId);
      } else {
        selectUnit(unitId);
      }
    },
    [
      state,
      selectedUnit,
      canCommandSelectedUnit,
      attackableTargets,
      canActHuman,
      activeFactionId,
      selectUnit,
      updateSelection,
    ],
  );

  const handleCityClick = useCallback(
    (cityId: string) => {
      selectCity(cityId);
    },
    [selectCity],
  );

  const handleCaravanClick = useCallback(
    (caravanId: string) => {
      if (!state) return;
      if (selectedUnit && canCommandSelectedUnit) {
        const attackable = attackableTargets.find(
          (target) =>
            target.target.kind === "caravan" && target.target.id === caravanId,
        );
        if (attackable) {
          updateSelection({ pendingAttack: attackable.target });
          return;
        }
      }
      const caravan = state.caravans.find((c) => c.id === caravanId);
      if (!caravan) return;
      const friendly = activeFactionId
        ? isFriendlyFaction(state, activeFactionId, caravan.factionId)
        : false;
      if (!friendly) return;
      selectCaravan(caravanId);
    },
    [
      state,
      selectedUnit,
      canCommandSelectedUnit,
      attackableTargets,
      activeFactionId,
      selectCaravan,
      updateSelection,
    ],
  );

  if (!state) return null;

  const selectedTile: Coord | null = selectedCity
    ? { x: selectedCity.x, y: selectedCity.y }
    : selectedUnit
      ? { x: selectedUnit.x, y: selectedUnit.y }
      : selectedCaravan
        ? { x: selectedCaravan.x, y: selectedCaravan.y }
        : null;

  const confirmAttack = () => {
    if (!selectedUnit || !pendingAttack) return;
    const result = session.sendCommand({
      type: "attack",
      factionId: activeFactionId!,
      attackerId: selectedUnit.id,
      target: pendingAttack,
    });
    if (result.ok) {
      updateSelection({ pendingAttack: null });
    }
  };

  const endTurn = () => {
    if (!activeFactionId) return;
    const result = session.sendCommand({
      type: "endTurn",
      factionId: activeFactionId,
    });
    if (result.ok) clearSelection();
  };

  const sortedCaravans = [...state.caravans].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );

  const activeCityOwner = selectedCity?.ownerFactionId ?? null;
  const cityCanAct = Boolean(
    canActHuman && selectedCity && activeCityOwner === activeFactionId,
  );

  return (
    <div className="ok-root flex flex-col gap-4">
      <TurnBanner
        state={state}
        matchName={session.matchName}
        aiThinking={session.aiThinking || session.isAiTurn}
        onSave={() => {
          void session.manualSave();
        }}
        onMenu={() => setMenuOpen(true)}
      />

      {session.manualSaveNote ? (
        <Banner
          kind="success"
          action={
            <Button variant="ghost" onClick={session.clearManualSaveNote}>
              Dismiss
            </Button>
          }
        >
          {session.manualSaveNote}
        </Banner>
      ) : null}

      {session.commandError ? (
        <Banner
          kind="error"
          role="alert"
          action={
            <Button variant="ghost" onClick={() => session.setCommandError(null)}>
              Dismiss
            </Button>
          }
        >
          {session.commandError}
        </Banner>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex flex-col gap-3">
          <Board
            state={state}
            selectedTile={selectedTile}
            hoverTile={hoverTile}
            reachableTiles={reachableTiles}
            attackTargets={attackableTargets.map((target) => ({
              x: target.x,
              y: target.y,
            }))}
            path={path}
            selectedUnitId={selectedUnitId}
            selectedCaravanId={selectedCaravanId}
            onTileClick={handleTileClick}
            onTileHover={setHoverTile}
            onUnitClick={handleUnitClick}
            onCityClick={handleCityClick}
            onCaravanClick={handleCaravanClick}
            attackAnimation={session.lastAttack}
            moveAnimation={session.lastMove}
          />
          <p className="ok-board-legend flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
            <span>
              <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm border border-[#9bcbff] bg-[rgba(92,164,255,0.35)] align-middle" />
Reachable hex
            </span>
            <span>
              <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm border border-[#ff9a9a] bg-[rgba(255,86,86,0.35)] align-middle" />
              Attack target
            </span>
            <span>
              <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm border border-[#f4d485] bg-[rgba(244,212,133,0.3)] align-middle" />
              Selected · dotted line previews the path
            </span>
            <span>
              <span className="mr-1 inline-block h-2.5 w-3.5 rounded-sm border-2 border-[#d6a948] bg-transparent align-middle" />
              Colored outline = faction territory (cities and nearby units)
            </span>
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <Panel className="flex flex-col gap-2">
            <SectionTitle>Turn Controls</SectionTitle>
            {canActHuman ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary" onClick={endTurn}>
                  End Turn
                </Button>
                <span className="text-[11px] text-[var(--ok-text-dim)]">
                  {selectedUnit
                    ? "Select blue/red tiles to move or attack."
                    : "Select a unit or city to give orders."}
                </span>
              </div>
            ) : (
              <p className="text-xs text-[var(--ok-gold-bright)]" role="status">
                {state.status === "active"
                  ? "AI is choosing its orders…"
                  : "The war is over."}
              </p>
            )}
          </Panel>

          {pendingPreview && selectedUnit ? (
            <AttackPreview
              preview={pendingPreview}
              onConfirm={confirmAttack}
              onCancel={() => updateSelection({ pendingAttack: null })}
              canConfirm={canCommandSelectedUnit}
            />
          ) : null}

          {selectedUnit ? (
            <UnitPanel
              state={state}
              unit={selectedUnit}
              canCommand={canCommandSelectedUnit}
              onWait={() => {
                if (!selectedUnit || !activeFactionId) return;
                session.sendCommand({
                  type: "wait",
                  factionId: activeFactionId,
                  unitId: selectedUnit.id,
                });
              }}
              onClear={clearSelection}
            />
          ) : null}

          {selectedCity ? (
            <CityPanel
              key={selectedCity.id}
              state={state}
              cityId={selectedCity.id}
              canAct={cityCanAct}
              onRecruit={(unitDefId) => {
                if (!activeFactionId || !selectedCity) return;
                session.sendCommand({
                  type: "recruit",
                  factionId: activeFactionId,
                  cityId: selectedCity.id,
                  unitDefId,
                });
              }}
              onDispatch={(toCityId, amount) => {
                if (!activeFactionId || !selectedCity) return;
                session.sendCommand({
                  type: "dispatchCaravan",
                  factionId: activeFactionId,
                  fromCityId: selectedCity.id,
                  toCityId,
                  amount,
                });
              }}
              onClear={clearSelection}
            />
          ) : null}

          {selectedCaravan ? (
            <CaravanPanel
              state={state}
              caravanId={selectedCaravan.id}
              onSelectCaravan={selectCaravan}
              onClear={clearSelection}
            />
          ) : null}

          {!selectedUnit && !selectedCity && !selectedCaravan && !pendingPreview ? (
            <Panel variant="parchment">
              <SectionTitle>Orders</SectionTitle>
              <p className="mt-2 text-xs leading-5">
                Select one of your units to see its reachable hexes and attack
                targets. Surround an enemy unit with two or more adjacent
                friendly units for +1 attack (three or more for +2). Select a
                city badge to inspect its treasury, recruit from it, or dispatch
                a caravan. Select a friendly caravan to follow its route and
                cargo.
              </p>
            </Panel>
          ) : null}

          {sortedCaravans.length > 0 ? (
            <section className="flex flex-col gap-2">
              <SectionTitle>Caravans on the Field</SectionTitle>
              <ul className="flex flex-col gap-1">
                {sortedCaravans.map((caravan) => {
                  const owner = state.setup.factions[caravan.factionId];
                  const destination = state.cities.find(
                    (c) => c.id === caravan.destinationCityId,
                  );
                  const friendly = activeFactionId
                    ? isFriendlyFaction(state, activeFactionId, caravan.factionId)
                    : false;
                  const attackable =
                    canCommandSelectedUnit &&
                    attackableTargets.some(
                      (target) =>
                        target.target.kind === "caravan" &&
                        target.target.id === caravan.id,
                    );
                  const clickable = friendly || attackable;
                  return (
                    <li key={caravan.id}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 rounded border border-[var(--ok-border)] bg-black/20 px-2 py-1.5 text-left text-[11px] hover:border-[var(--ok-gold-dim)] disabled:cursor-default disabled:opacity-70"
                        disabled={!clickable}
                        onClick={() => {
                          if (attackable) {
                            updateSelection({
                              pendingAttack: { kind: "caravan", id: caravan.id },
                            });
                          } else if (friendly) {
                            selectCaravan(caravan.id);
                          }
                        }}
                        title={
                          clickable
                            ? "Select caravan"
                            : "Enemy caravan — select a unit in range to attack it"
                        }
                      >
                        <span className="flex items-center gap-1.5">
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: owner?.color ?? "#888" }}
                          />
                          <CartIcon size={16} color={owner?.color} />
                          <span>
                            {owner?.name ?? caravan.factionId} · ({caravan.x},
                            {caravan.y})
                          </span>
                        </span>
                        <span className="flex items-center gap-1 text-[var(--ok-gold-bright)]">
                          <CoinIcon size={10} /> {caravan.cargo} →{" "}
                          {destination?.name ?? caravan.destinationCityId} ·
                          life {caravan.life}/{caravan.maxLife}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          <BattleLog state={state} />
        </div>
      </div>

      <Modal
        open={menuOpen}
        title="Campaign Menu"
        onClose={() => setMenuOpen(false)}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setMenuOpen(false);
                router.push("/play-store/octagon-kingdoms/saved");
              }}
            >
              Saved Games
            </Button>
            <Button
              onClick={() => {
                setMenuOpen(false);
                router.push("/play-store/octagon-kingdoms/new");
              }}
            >
              New Skirmish
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setMenuOpen(false);
                void session.flush().then(() => {
                  router.push("/play-store/octagon-kingdoms");
                });
              }}
            >
              Quit to Hub
            </Button>
          </>
        }
      >
        <p className="text-xs leading-5 text-[var(--ok-text-dim)]">
          Quitting leaves this campaign in progress. Your autosave stays under
          Saved Games, so you can resume it later from the same turn.
        </p>
      </Modal>

      {state.status === "finished" ? (
        <GameOverOverlay
          state={state}
          canWatchReplay={Boolean(session.matchId)}
          onWatchReplay={() => {
            if (session.matchId) {
              router.push(
                `/play-store/octagon-kingdoms/replays/${session.matchId}`,
              );
            }
          }}
          onNewSkirmish={() => router.push("/play-store/octagon-kingdoms/new")}
          onBackToHub={() => router.push("/play-store/octagon-kingdoms")}
        />
      ) : null}
    </div>
  );
}
