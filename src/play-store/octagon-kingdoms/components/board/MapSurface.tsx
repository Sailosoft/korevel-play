"use client";

import { memo, useMemo, type ReactNode } from "react";
import { TERRAIN_INFO } from "../../data/terrain";
import { boardPixelSize, cellCenter, hexPoints } from "../../engine/hex";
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
}

function pointsString(list: Coord[]): string {
  return list
    .map((p) => `${cellCenter(p.x, p.y).x.toFixed(1)},${cellCenter(p.x, p.y).y.toFixed(1)}`)
    .join(" ");
}

function cellCenterString(x: number, y: number): string {
  const c = cellCenter(x, y);
  return `${c.x.toFixed(1)} ${c.y.toFixed(1)}`;
}

function CityStructure({ city }: { city: CityDef }) {
  const c = cellCenter(city.x, city.y);
  return (
    <g transform={`translate(${(c.x - c.x).toFixed(1)} 0)`} aria-hidden="true">
      <rect
        x={c.x - 15}
        y={c.y + 2}
        width="30"
        height="17"
        rx="1"
        fill="#d9cfb8"
        stroke="#4b3a24"
        strokeWidth="1.2"
      />
      <rect
        x={c.x - 19}
        y={c.y - 5}
        width="8"
        height="24"
        rx="1"
        fill="#cfc3a8"
        stroke="#4b3a24"
        strokeWidth="1.2"
      />
      <rect
        x={c.x + 11}
        y={c.y - 5}
        width="8"
        height="24"
        rx="1"
        fill="#cfc3a8"
        stroke="#4b3a24"
        strokeWidth="1.2"
      />
      <path
        d={`M${c.x - 19} ${c.y - 5} v-4 h3 v2 h2 v-2 h3 v4 Z M${c.x + 11} ${c.y - 5} v-4 h3 v2 h2 v-2 h3 v4 Z`}
        fill="#cfc3a8"
        stroke="#4b3a24"
        strokeWidth="1"
      />
      <path
        d={`M${c.x - 5} ${c.y + 19} v-9 a5 5 0 0 1 10 0 v9 Z`}
        fill="#3b2b1b"
      />
      <rect
        x={c.x - 4}
        y={c.y + 3}
        width="8"
        height="7"
        fill="#9a8a6d"
        stroke="#4b3a24"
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
            d={`M${c.x - 25} ${c.y} H${c.x + 25} M${c.x} ${c.y - 25} V${c.y + 25}`}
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
              d={`M${c.x - 28} ${c.y + 24} L${c.x - 10} ${c.y - 18} L${c.x + 3} ${c.y + 8} L${c.x + 15} ${c.y - 7} L${c.x + 29} ${c.y + 24} Z`}
              fill="#7e7770"
              stroke="#332d28"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d={`M${c.x - 16} ${c.y - 7} L${c.x - 10} ${c.y - 18} L${c.x - 4} ${c.y - 7} L${c.x - 8} ${c.y - 10} L${c.x - 11} ${c.y - 5} Z`}
              fill="#e3ddd3"
              opacity="0.85"
            />
            <path
              d={`M${c.x + 10} ${c.y} L${c.x + 15} ${c.y - 7} L${c.x + 20} ${c.y} L${c.x + 16} ${c.y - 2} Z`}
              fill="#e3ddd3"
              opacity="0.75"
            />
            <path
              d={`M${c.x - 12} ${c.y + 4} L${c.x - 4} ${c.y + 18}`}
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
            x={cellCenterString(x, y).split(" ")[0]}
            y={cellCenterString(x, y).split(" ")[1]}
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
      <rect x="0" y="0" width={boardWidth} height={boardHeight} fill="url(#ok-board-wood)" />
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
}: MapSurfaceProps) {
  const { width: viewWidth, height: viewHeight } = boardPixelSize(
    map.width,
    map.height,
  );
  const pathPoints = useMemo(() => {
    if (!path || path.length < 2) return null;
    return pointsString(path);
  }, [path]);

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
