import type { Coord } from "./types";

/**
 * Pointy-top hexagon geometry with odd-r offset rows (odd rows shifted right).
 * A cell is addressed by integer column x and row y; every row alternates by
 * half a hex width, producing a seamless honeycomb.
 */
export const HEX_RADIUS = 44;
export const HEX_WIDTH = Math.sqrt(3) * HEX_RADIUS;
export const HEX_ROW_SPACING = 1.5 * HEX_RADIUS;
export const HEX_PAD = 26;

export interface PixelSize {
  width: number;
  height: number;
}

export function boardPixelSize(width: number, height: number): PixelSize {
  return {
    width: width * HEX_WIDTH + HEX_WIDTH / 2 + HEX_PAD * 2,
    height: (height - 1) * HEX_ROW_SPACING + HEX_RADIUS * 2 + HEX_PAD * 2,
  };
}

/** Center of hex cell (x, y) in board pixel coordinates. */
export function cellCenter(x: number, y: number): Coord {
  return {
    x:
      HEX_PAD +
      HEX_WIDTH / 2 +
      x * HEX_WIDTH +
      (y % 2 === 1 ? HEX_WIDTH / 2 : 0),
    y: HEX_PAD + HEX_RADIUS + y * HEX_ROW_SPACING,
  };
}

export function hexVerticesAt(
  cx: number,
  cy: number,
  radius: number = HEX_RADIUS,
): Coord[] {
  const vertices: Coord[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 3;
    vertices.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  }
  return vertices;
}

export function hexVertices(x: number, y: number): Coord[] {
  const center = cellCenter(x, y);
  return hexVerticesAt(center.x, center.y);
}

export function pointsToSvg(points: Coord[]): string {
  return points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
}

export function hexPoints(x: number, y: number): string {
  return pointsToSvg(hexVertices(x, y));
}

export function hexPath(x: number, y: number): string {
  const points = hexVertices(x, y);
  return `M ${points.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" L ")} Z`;
}

export function isInBounds(
  x: number,
  y: number,
  width: number,
  height: number,
): boolean {
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    x >= 0 &&
    y >= 0 &&
    x < width &&
    y < height
  );
}

export function isPlayableCell(
  x: number,
  y: number,
  width: number,
  height: number,
): boolean {
  return isInBounds(x, y, width, height);
}

export function inBounds(c: Coord, width: number, height: number): boolean {
  return isInBounds(c.x, c.y, width, height);
}

/**
 * Six neighbour deltas for a pointy-top odd-r row, in clockwise order starting
 * upper-right.
 */
export function hexNeighborDeltas(row: number): Coord[] {
  if (row % 2 === 0) {
    return [
      { x: 0, y: -1 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 1 },
      { x: -1, y: 0 },
      { x: -1, y: -1 },
    ];
  }
  return [
    { x: 1, y: -1 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
  ];
}

export function neighbors(
  x: number,
  y: number,
  width: number,
  height: number,
): Coord[] {
  const result: Coord[] = [];
  for (const delta of hexNeighborDeltas(y)) {
    const c = { x: x + delta.x, y: y + delta.y };
    if (inBounds(c, width, height)) {
      result.push(c);
    }
  }
  return result;
}

/** Axial/cube hexagonal distance between two odd-r offset coordinates. */
export function hexDistance(a: Coord, b: Coord): number {
  const aq = a.x - (a.y - (Math.abs(a.y) % 2)) / 2;
  const ar = a.y;
  const as = -aq - ar;
  const bq = b.x - (b.y - (Math.abs(b.y) % 2)) / 2;
  const br = b.y;
  const bs = -bq - br;
  return Math.max(
    Math.abs(aq - bq),
    Math.abs(ar - br),
    Math.abs(as - bs),
  );
}

export function manhattan(a: Coord, b: Coord): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function coordsEqual(a: Coord, b: Coord): boolean {
  return a.x === b.x && a.y === b.y;
}
