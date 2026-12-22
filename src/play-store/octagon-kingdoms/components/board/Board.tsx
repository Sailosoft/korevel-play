"use client";

import { useMemo } from "react";
import { terrainLabel } from "../../data/terrain";
import {
  caravansAt,
  cityAt,
  terrainAtCell,
  unitAt,
  unitDefOf,
} from "../../engine/movement";
import {
  boardPixelSize,
  cellCenter,
  HEX_RADIUS,
  HEX_WIDTH,
} from "../../engine/hex";
import { computeTerritoryControl } from "../../engine/territory";
import type {
  CaravanState,
  Coord,
  GameState,
  ReachableTile,
} from "../../engine/types";
import AttackAnimation, { type AttackFxEvent } from "./AttackAnimation";
import BoardViewport from "./BoardViewport";
import MoveAnimation, { type MoveFxEvent } from "./MoveAnimation";
import CaravanToken from "./CaravanToken";
import CityBadge from "./CityBadge";
import MapSurface from "./MapSurface";
import UnitToken from "./UnitToken";

export interface BoardProps {
  state: GameState;
  selectedTile?: Coord | null;
  hoverTile?: Coord | null;
  reachableTiles?: ReachableTile[];
  attackTargets?: Array<{ x: number; y: number }>;
  path?: Coord[] | null;
  selectedUnitId?: string | null;
  selectedCaravanId?: string | null;
  onTileClick?: (x: number, y: number) => void;
  onTileHover?: (tile: Coord | null) => void;
  onUnitClick?: (unitId: string) => void;
  onCityClick?: (cityId: string) => void;
  onCaravanClick?: (caravanId: string) => void;
  attackAnimation?: { seq: number; event: AttackFxEvent } | null;
  moveAnimation?: { seq: number; event: MoveFxEvent } | null;
}

function describeCell(state: GameState, x: number, y: number): string {
  const parts: string[] = [`Tile ${x},${y}`, terrainLabel(terrainAtCell(state, x, y))];
  const city = cityAt(state, x, y);
  if (city) {
    const owner = city.ownerFactionId
      ? state.setup.factions[city.ownerFactionId]?.name ?? city.ownerFactionId
      : "Neutral";
    parts.push(`city ${city.name} owned by ${owner}`);
  }
  const unit = unitAt(state, x, y);
  if (unit) {
    const def = state.setup.units[unit.defId];
    const owner = state.setup.factions[unit.factionId]?.name ?? unit.factionId;
    parts.push(`${owner} ${def?.name ?? unit.defId} life ${unit.life}`);
  }
  const caravans = caravansAt(state, x, y);
  if (caravans.length > 0) {
    parts.push(
      `${caravans.length} caravan${caravans.length === 1 ? "" : "s"}`,
    );
  }
  return parts.join(", ");
}

export default function Board({
  state,
  selectedTile = null,
  hoverTile = null,
  reachableTiles = [],
  attackTargets = [],
  path = null,
  selectedUnitId = null,
  selectedCaravanId = null,
  onTileClick,
  onTileHover,
  onUnitClick,
  onCityClick,
  onCaravanClick,
  attackAnimation = null,
  moveAnimation = null,
}: BoardProps) {
  const map = state.setup.map;
  const width = map.width;
  const height = map.height;
  const { width: contentWidth, height: contentHeight } = boardPixelSize(
    width,
    height,
  );

  const caravanGroups = useMemo(() => {
    const record: Record<string, CaravanState[]> = {};
    for (const caravan of state.caravans) {
      const key = `${caravan.x},${caravan.y}`;
      if (!record[key]) record[key] = [];
      record[key].push(caravan);
    }
    return Object.entries(record).map(([key, caravans]) => {
      const [x, y] = key.split(",").map(Number);
      return { x, y, caravans };
    });
  }, [state.caravans]);

  const territoryControl = useMemo(
    () => computeTerritoryControl(state),
    [state],
  );
  const factionColors = useMemo(() => {
    const colors: Record<string, string> = {};
    for (const [id, faction] of Object.entries(state.setup.factions)) {
      colors[id] = faction.color;
    }
    return colors;
  }, [state.setup.factions]);

  const rowUnits = state.units;
  const rowCities = state.cities;

  return (
    <BoardViewport contentWidth={contentWidth} contentHeight={contentHeight}>
      <div
        className="relative"
        style={{ width: contentWidth, height: contentHeight }}
      >
        <MapSurface
          map={map}
          selectedTile={selectedTile}
          hoverTile={hoverTile}
          reachableTiles={reachableTiles}
          attackTiles={attackTargets}
          path={path}
          territoryControl={territoryControl}
          factionColors={factionColors}
        />
        <div
          className="absolute left-0 top-0"
          style={{ width: contentWidth, height: contentHeight }}
        >
          {Array.from({ length: height }, (_, y) =>
            Array.from({ length: width }, (_, x) => {
              const center = cellCenter(x, y);
              const reachable = reachableTiles.some(
                (tile) => tile.x === x && tile.y === y,
              );
              const attack = attackTargets.some(
                (tile) => tile.x === x && tile.y === y,
              );
              return (
                <button
                  key={`cell-${x},${y}`}
                  type="button"
                  className="ok-cell"
                  aria-label={describeCell(state, x, y)}
                  onClick={() => onTileClick?.(x, y)}
                  onPointerEnter={() => onTileHover?.({ x, y })}
                  onPointerLeave={() => onTileHover?.(null)}
                  onFocus={() => onTileHover?.({ x, y })}
                  onBlur={() => onTileHover?.(null)}
                  style={{
                    left: center.x - HEX_WIDTH / 2,
                    top: center.y - HEX_RADIUS,
                    width: HEX_WIDTH,
                    height: HEX_RADIUS * 2,
                    zIndex: attack ? 12 : reachable ? 11 : 10,
                  }}
                />
              );
            }),
          )}

          {caravanGroups.map((group) => {
            const center = cellCenter(group.x, group.y);
            const first = group.caravans[0];
            const faction = state.setup.factions[first.factionId];
            const tileOccupied = Boolean(
              unitAt(state, group.x, group.y) || cityAt(state, group.x, group.y),
            );
            return (
              <CaravanToken
                key={`caravan-group-${group.x},${group.y}`}
                caravans={group.caravans}
                faction={faction}
                selected={group.caravans.some((c) => c.id === selectedCaravanId)}
                left={center.x - 18}
                top={tileOccupied ? center.y + 2 : center.y - 17}
                onClick={onCaravanClick}
              />
            );
          })}

          {rowUnits.map((unit) => {
            if (moveAnimation && unit.id === moveAnimation.event.unitId) {
              return null;
            }
            const def = unitDefOf(state, unit);
            const faction = state.setup.factions[unit.factionId];
            const center = cellCenter(unit.x, unit.y);
            const onCity = Boolean(cityAt(state, unit.x, unit.y));
            const size = onCity ? 36 : 40;
            const left = center.x - size / 2;
            const top = onCity ? center.y - 8 : center.y - size / 2;
            return (
              <UnitToken
                key={unit.id}
                unit={unit}
                def={def}
                faction={faction}
                selected={unit.id === selectedUnitId}
                left={left}
                top={top}
                size={size}
                onClick={onUnitClick}
              />
            );
          })}

          {rowCities.map((city) => {
            const owner = city.ownerFactionId
              ? state.setup.factions[city.ownerFactionId]
              : undefined;
            const garrison = unitAt(state, city.x, city.y);
            return (
              <CityBadge
                key={city.id}
                city={city}
                owner={owner}
                selected={
                  Boolean(selectedTile) &&
                  selectedTile!.x === city.x &&
                  selectedTile!.y === city.y
                }
                garrisonLife={garrison ? garrison.life : null}
                onClick={onCityClick}
              />
            );
          })}

          {moveAnimation ? (
            <MoveAnimation
              key={moveAnimation.seq}
              seq={moveAnimation.seq}
              state={state}
              event={moveAnimation.event}
            />
          ) : null}

          {attackAnimation ? (
            <AttackAnimation
              key={attackAnimation.seq}
              state={state}
              event={attackAnimation.event}
            />
          ) : null}
        </div>
      </div>
    </BoardViewport>
  );
}
