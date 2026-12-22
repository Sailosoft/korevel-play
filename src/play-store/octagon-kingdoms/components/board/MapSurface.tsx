"use client";

import { memo, useMemo, type ReactNode } from "react";
import { TERRAIN_INFO } from "../../data/terrain";
import {
  boardPixelSize,
  cellCenter,
  hexNeighborDeltas,
  hexPoints,
  hexVertices,
} from "../../engine/hex";
import type { CityDef, Coord, MapDef } from "../../engine/types";

export interface MapSurfaceProps {
  map: MapDef;
  selectedTile?: Coord | null;
  hoverTile?: Coord | null;
  reachableTiles?: Array<{ x: number; y: number }>;
  attackTiles?: Coord[];
  path?: Coord[] | null;
  showCities?: boolean;
  responsive?: boolean;
  territoryControl?: Array<string | null>;
  factionColors?: Record<string, string>;
}

function pointsString(list: Coord[]): string {
  return list
    .map((p) => {
      const c = cellCenter(p.x, p.y);
      return `${c.x.toFixed(1)},${c.y.toFixed(1)}`;
    })
    .join(" ");
}

function CityStructure({ city }: { city: CityDef }) {
  const c = cellCenter(city.x, city.y);
  const tier = city.tier ?? "small";
  const outline = "#3b2a17";
  const stone = "#d9cfb8";
  const stoneDark = "#b7a98b";
  const plaster = "#e9dcbf";
  const roof = "#8d3a2a";
  const gold = "#e0b04c";

  if (tier === "small") {
    return (
      <g transform={`translate(${c.x} ${c.y + 10})`} aria-hidden="true">
        <ellipse cx="0" cy="12" rx="17" ry="5" fill="rgba(0,0,0,0.25)" />
        <rect
          x="-14"
          y="-2"
          width="9"
          height="16"
          fill={stoneDark}
          stroke={outline}
          strokeWidth="1"
        />
        <path
          d="M-15 -2 L-9.5 -9 L-4 -2 Z"
          fill={roof}
          stroke={outline}
          strokeWidth="1"
        />
        <rect
          x="-4"
          y="4"
          width="15"
          height="10"
          fill={plaster}
          stroke={outline}
          strokeWidth="1"
        />
        <path
          d="M-6 4 L3.5 -3 L13 4 Z"
          fill={roof}
          stroke={outline}
          strokeWidth="1"
        />
        <rect x="1" y="8" width="4" height="6" fill="#4a321d" />
        <rect x="8" y="7" width="3" height="3" fill="#6a4a2a" />
        <path d="M-16 14 H14" stroke="#6a4a2a" strokeWidth="1.4" />
      </g>
    );
  }

  if (tier === "large") {
    return (
      <g transform={`translate(${c.x} ${c.y + 14})`} aria-hidden="true">
        <ellipse cx="0" cy="12" rx="24" ry="7" fill="rgba(0,0,0,0.28)" />
        <rect
          x="-21"
          y="0"
          width="42"
          height="14"
          fill={stone}
          stroke={outline}
          strokeWidth="1.2"
        />
        <path
          d="M-21 0 h4 v-4 h4 v4 h4 v-4 h4 v4 h4 v-4 h4 v4 h4 v-4 h4 v4 h4 v-4 h4 v4 h4 v14 h-42 Z"
          fill={stone}
          stroke={outline}
          strokeWidth="1"
        />
        <rect
          x="-24"
          y="-8"
          width="9"
          height="22"
          fill={stoneDark}
          stroke={outline}
          strokeWidth="1.2"
        />
        <path
          d="M-25 -8 L-19.5 -16 L-14 -8 Z"
          fill={roof}
          stroke={outline}
          strokeWidth="1"
        />
        <rect
          x="15"
          y="-8"
          width="9"
          height="22"
          fill={stoneDark}
          stroke={outline}
          strokeWidth="1.2"
        />
        <path
          d="M14 -8 L19.5 -16 L25 -8 Z"
          fill={roof}
          stroke={outline}
          strokeWidth="1"
        />
        <rect
          x="-8"
          y="-7"
          width="16"
          height="21"
          fill={stoneDark}
          stroke={outline}
          strokeWidth="1.2"
        />
        <path
          d="M-10 -7 L0 -15 L10 -7 Z"
          fill={roof}
          stroke={outline}
          strokeWidth="1"
        />
        <path d="M-5 14 v-7 a5 5 0 0 1 10 0 v7 Z" fill="#3b2a19" />
        <rect x="-5" y="-2" width="3" height="4" fill="#6b4c2a" />
        <rect x="2" y="-2" width="3" height="4" fill="#6b4c2a" />
        <path d="M0 -21 V-14 M0 -21 L8 -19 L0 -16" stroke={gold} strokeWidth="1.2" fill={gold} />
      </g>
    );
  }

  return (
    <g transform={`translate(${c.x} ${c.y + 16})`} aria-hidden="true">
      <ellipse cx="0" cy="12" rx="28" ry="8" fill="rgba(0,0,0,0.3)" />
      <rect
        x="-25"
        y="2"
        width="50"
        height="13"
        fill={stone}
        stroke={outline}
        strokeWidth="1.3"
      />
      <path
        d="M-25 2 h4 v-4 h4 v4 h4 v-4 h4 v4 h6 v-4 h4 v4 h6 v-4 h4 v4 h4 v-4 h4 v4 h4 v-4 h4 v4 h4 v-4 h4 v4 h4 v13 h-50 Z"
        fill={stone}
        stroke={outline}
        strokeWidth="1"
      />
      <rect
        x="-29"
        y="-10"
        width="10"
        height="25"
        fill={stoneDark}
        stroke={outline}
        strokeWidth="1.2"
      />
      <path
        d="M-30 -10 L-24 -20 L-18 -10 Z"
        fill="#7a2f22"
        stroke={outline}
        strokeWidth="1"
      />
      <rect
        x="19"
        y="-10"
        width="10"
        height="25"
        fill={stoneDark}
        stroke={outline}
        strokeWidth="1.2"
      />
      <path
        d="M18 -10 L24 -20 L30 -10 Z"
        fill="#7a2f22"
        stroke={outline}
        strokeWidth="1"
      />
      <rect
        x="-13"
        y="-8"
        width="9"
        height="21"
        fill={stoneDark}
        stroke={outline}
        strokeWidth="1.1"
      />
      <path d="M-14 -8 L-8.5 -16 L-3 -8 Z" fill={roof} />
      <rect
        x="4"
        y="-8"
        width="9"
        height="21"
        fill={stoneDark}
        stroke={outline}
        strokeWidth="1.1"
      />
      <path d="M3 -8 L8.5 -16 L14 -8 Z" fill={roof} />
      <rect
        x="-9"
        y="-16"
        width="18"
        height="30"
        fill="#e2d8c1"
        stroke={outline}
        strokeWidth="1.3"
      />
      <path
        d="M-11 -16 L0 -29 L11 -16 Z"
        fill="#7a2f22"
        stroke={outline}
        strokeWidth="1.1"
      />
      <path
        d="M-4 -29 L0 -36 L4 -29 Z"
        fill={gold}
        stroke={outline}
        strokeWidth="0.8"
      />
      <path d="M-9 -11 H9" stroke={gold} strokeWidth="2.2" />
      <path d="M-7 15 v-8 a7 7 0 0 1 14 0 v8 Z" fill="#332314" />
      <path
        d="M-7 15 v-8 a7 7 0 0 1 14 0 v8"
        fill="none"
        stroke={gold}
        strokeWidth="1"
      />
      <rect x="-5" y="-7" width="3" height="5" fill="#6b4c2a" />
      <rect x="2" y="-7" width="3" height="5" fill="#6b4c2a" />
      <rect x="-5" y="0" width="3" height="4" fill="#6b4c2a" />
      <rect x="2" y="0" width="3" height="4" fill="#6b4c2a" />
      <path
        d="M-24 -20 V-27 M-24 -27 L-17 -25 L-24 -22"
        fill={gold}
        stroke={outline}
        strokeWidth="0.8"
      />
      <path
        d="M24 -20 V-27 M24 -27 L17 -25 L24 -22"
        fill={gold}
        stroke={outline}
        strokeWidth="0.8"
      />
    </g>
  );
}

const StaticTerrain = memo(function StaticTerrain({
  map,
  showCities = true,
}: {
  map: MapDef;
  showCities?: boolean;
}) {
  const width = map.width;
  const height = map.height;
  const cells: ReactNode[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const terrain = map.terrain[y * width + x] ?? "plain";
      const info = TERRAIN_INFO[terrain];
      const c = cellCenter(x, y);
      const points = hexPoints(x, y);
      const fill =
        terrain === "plain"
          ? (x + y) % 2 === 0
            ? info.color
            : "#b1a071"
          : info.color;
      let detail: ReactNode = null;
      if (terrain === "road") {
        detail = (
          <path
            d={`M${c.x - 22} ${c.y} H${c.x + 22} M${c.x} ${c.y - 24} V${c.y + 24}`}
            stroke="#a68c5c"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.45"
          />
        );
      } else if (terrain === "highland") {
        detail = (
          <>
            <path
              d={`M${c.x - 22} ${c.y + 12} Q${c.x - 8} ${c.y - 14} ${c.x + 6} ${c.y + 6} Q${c.x + 16} ${c.y - 6} ${c.x + 25} ${c.y + 14}`}
              fill="none"
              stroke="#5c693f"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.8"
            />
            <path
              d={`M${c.x - 14} ${c.y + 21} Q${c.x - 2} ${c.y + 6} ${c.x + 12} ${c.y + 21}`}
              fill="none"
              stroke="#6e7c4c"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.75"
            />
          </>
        );
      } else if (terrain === "mountain") {
        detail = (
          <>
            <path
              d={`M${c.x - 24} ${c.y + 22} L${c.x - 8} ${c.y - 16} L${c.x + 3} ${c.y + 8} L${c.x + 13} ${c.y - 6} L${c.x + 25} ${c.y + 22} Z`}
              fill="#7e7770"
              stroke="#332d28"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d={`M${c.x - 14} ${c.y - 6} L${c.x - 8} ${c.y - 16} L${c.x - 2} ${c.y - 6} L${c.x - 6} ${c.y - 9} L${c.x - 9} ${c.y - 4} Z`}
              fill="#e3ddd3"
              opacity="0.85"
            />
            <path
              d={`M${c.x + 9} ${c.y + 1} L${c.x + 13} ${c.y - 6} L${c.x + 18} ${c.y + 1} L${c.x + 14} ${c.y - 1} Z`}
              fill="#e3ddd3"
              opacity="0.75"
            />
            <path
              d={`M${c.x - 10} ${c.y + 5} L${c.x - 3} ${c.y + 17}`}
              stroke="#4a433c"
              strokeWidth="1.2"
              opacity="0.7"
            />
          </>
        );
      }
      cells.push(
        <g key={`${x},${y}`}>
          <polygon
            points={points}
            fill={fill}
            stroke="#3a2e1f"
            strokeWidth="1.4"
          />
          <polygon
            points={points}
            fill="none"
            stroke="rgba(255,238,190,0.16)"
            strokeWidth="1"
          />
          {detail}
          <text
            x={c.x}
            y={c.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="7"
            fill="rgba(42,32,22,0.28)"
            pointerEvents="none"
          >
            {x},{y}
          </text>
        </g>,
      );
    }
  }

  const cityStructures = showCities ? map.cities : [];
  const { width: boardWidth, height: boardHeight } = boardPixelSize(width, height);

  return (
    <g>
      <defs>
        <pattern
          id="ok-board-wood"
          width="72"
          height="72"
          patternUnits="userSpaceOnUse"
        >
          <rect width="72" height="72" fill="#20160e" />
          <path
            d="M0 18 H72 M0 54 H72"
            stroke="rgba(255,226,170,0.04)"
            strokeWidth="1"
          />
          <path
            d="M18 0 V72 M54 0 V72"
            stroke="rgba(0,0,0,0.16)"
            strokeWidth="1"
          />
          <circle cx="36" cy="36" r="1.5" fill="rgba(214,169,72,0.06)" />
        </pattern>
        <radialGradient id="ok-board-vignette" cx="50%" cy="50%" r="75%">
          <stop offset="55%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.42" />
        </radialGradient>
      </defs>
      <rect
        x="0"
        y="0"
        width={boardWidth}
        height={boardHeight}
        fill="url(#ok-board-wood)"
      />
      <rect
        x="0"
        y="0"
        width={boardWidth}
        height={boardHeight}
        fill="url(#ok-board-vignette)"
      />
      <rect
        x="5"
        y="5"
        width={boardWidth - 10}
        height={boardHeight - 10}
        rx="5"
        fill="none"
        stroke="rgba(214,169,72,0.42)"
        strokeWidth="1.4"
      />
      <rect
        x="9"
        y="9"
        width={boardWidth - 18}
        height={boardHeight - 18}
        rx="3"
        fill="none"
        stroke="rgba(70,47,25,0.85)"
        strokeWidth="2"
      />
      <g
        fill="none"
        stroke="rgba(244,212,133,0.5)"
        strokeWidth="1.4"
        strokeLinecap="round"
      >
        <path d="M18 38 V18 H38" />
        <path d={`M${boardWidth - 18} 38 V18 H${boardWidth - 38}`} />
        <path d={`M18 ${boardHeight - 38} V${boardHeight - 18} H38`} />
        <path
          d={`M${boardWidth - 18} ${boardHeight - 38} V${boardHeight - 18} H${boardWidth - 38}`}
        />
      </g>
      <g fill="rgba(214,169,72,0.45)">
        <path d="M18 18 l5 5 -5 5 -5 -5 Z" />
        <path d={`M${boardWidth - 18} 18 l5 5 -5 5 -5 -5 Z`} />
        <path d={`M18 ${boardHeight - 18} l5 5 -5 5 -5 -5 Z`} />
        <path
          d={`M${boardWidth - 18} ${boardHeight - 18} l5 5 -5 5 -5 -5 Z`}
        />
      </g>
      {cells}
      {cityStructures.map((city) => (
        <CityStructure key={city.id} city={city} />
      ))}
    </g>
  );
});

export default function MapSurface({
  map,
  selectedTile = null,
  hoverTile = null,
  reachableTiles = [],
  attackTiles = [],
  path = null,
  showCities = true,
  responsive = false,
  territoryControl,
  factionColors,
}: MapSurfaceProps) {
  const { width: viewWidth, height: viewHeight } = boardPixelSize(
    map.width,
    map.height,
  );
  const pathPoints = useMemo(() => {
    if (!path || path.length < 2) return null;
    return pointsString(path);
  }, [path]);

  const territory = useMemo(() => {
    if (!territoryControl || !factionColors) {
      return { fills: [] as ReactNode[], borders: [] as Array<{ key: string; x1: number; y1: number; x2: number; y2: number; color: string }> };
    }
    const width = map.width;
    const height = map.height;
    const fills: ReactNode[] = [];
    const borders: Array<{
      key: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
    }> = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = y * width + x;
        const controller = territoryControl[idx] ?? null;
        if (!controller) continue;
        const color = factionColors[controller];
        if (!color) continue;
        fills.push(
          <polygon
            key={`terr-fill-${x},${y}`}
            points={hexPoints(x, y)}
            fill={color}
            opacity="0.09"
          />,
        );
        const vertices = hexVertices(x, y);
        const deltas = hexNeighborDeltas(y);
        for (let side = 0; side < deltas.length; side += 1) {
          const nx = x + deltas[side].x;
          const ny = y + deltas[side].y;
          const neighborController =
            nx >= 0 && ny >= 0 && nx < width && ny < height
              ? (territoryControl[ny * width + nx] ?? null)
              : null;
          if (neighborController === controller) continue;
          const a = vertices[side];
          const b = vertices[(side + 1) % 6];
          borders.push({
            key: `${x},${y},${side}`,
            x1: a.x,
            y1: a.y,
            x2: b.x,
            y2: b.y,
            color,
          });
        }
      }
    }
    return { fills, borders };
  }, [map.width, map.height, territoryControl, factionColors]);

  return (
    <svg
      width={responsive ? "100%" : viewWidth}
      height={responsive ? "100%" : viewHeight}
      viewBox={`0 0 ${viewWidth} ${viewHeight}`}
      preserveAspectRatio="xMidYMid meet"
      className="block select-none"
      aria-hidden="true"
      style={{ pointerEvents: "none" }}
    >
      <StaticTerrain map={map} showCities={showCities} />
      {territory.fills}
      {reachableTiles.map((tile) => (
        <polygon
          key={`reach-${tile.x},${tile.y}`}
          points={hexPoints(tile.x, tile.y)}
          fill="rgba(92,164,255,0.28)"
          stroke="#9bcbff"
          strokeWidth="1.8"
        />
      ))}
      {attackTiles.map((tile) => (
        <polygon
          key={`attack-${tile.x},${tile.y}`}
          points={hexPoints(tile.x, tile.y)}
          fill="rgba(255,86,86,0.3)"
          stroke="#ff9a9a"
          strokeWidth="2.2"
        />
      ))}
      {territory.borders.length > 0 ? (
        <>
          <g stroke="rgba(8,5,3,0.8)" strokeWidth="6.5" strokeLinecap="round">
            {territory.borders.map((line) => (
              <line
                key={`terr-outline-${line.key}`}
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
              />
            ))}
          </g>
          <g strokeWidth="3.8" strokeLinecap="round">
            {territory.borders.map((line) => (
              <line
                key={`terr-border-${line.key}`}
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                stroke={line.color}
              />
            ))}
          </g>
        </>
      ) : null}
      {pathPoints ? (
        <polyline
          points={pathPoints}
          fill="none"
          stroke="#ffe38c"
          strokeWidth="3"
          strokeDasharray="2 8"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.92"
        />
      ) : null}
      {hoverTile && !(selectedTile && hoverTile.x === selectedTile.x && hoverTile.y === selectedTile.y) ? (
        <polygon
          points={hexPoints(hoverTile.x, hoverTile.y)}
          fill="none"
          stroke="rgba(255,238,180,0.55)"
          strokeWidth="1.8"
        />
      ) : null}
      {selectedTile ? (
        <polygon
          points={hexPoints(selectedTile.x, selectedTile.y)}
          fill="rgba(244,212,133,0.14)"
          stroke="#f4d485"
          strokeWidth="3.2"
        />
      ) : null}
    </svg>
  );
}
