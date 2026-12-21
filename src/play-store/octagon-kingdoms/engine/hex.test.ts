import { describe, expect, test } from "bun:test";
import {
  HEX_RADIUS,
  HEX_ROW_SPACING,
  HEX_WIDTH,
  boardPixelSize,
  cellCenter,
  hexDistance,
  hexPoints,
  hexVertices,
  isPlayableCell,
  neighbors,
} from "./hex";

describe("hex geometry", () => {
  test("produces six vertices per cell", () => {
    const vertices = hexVertices(2, 3);
    expect(vertices).toHaveLength(6);
    const unique = new Set(
      vertices.map((v) => `${v.x.toFixed(3)},${v.y.toFixed(3)}`),
    );
    expect(unique.size).toBe(6);
    expect(hexPoints(2, 3).split(" ")).toHaveLength(6);
  });

  test("centers alternate by half a width on odd rows", () => {
    const even = cellCenter(0, 0);
    const odd = cellCenter(0, 1);
    const nextEven = cellCenter(0, 2);
    expect(odd.x - even.x).toBeCloseTo(HEX_WIDTH / 2, 6);
    expect(odd.y - even.y).toBeCloseTo(HEX_ROW_SPACING, 6);
    expect(nextEven.x).toBeCloseTo(even.x, 6);
    expect(nextEven.y - even.y).toBeCloseTo(HEX_ROW_SPACING * 2, 6);
    expect(cellCenter(1, 0).x - even.x).toBeCloseTo(HEX_WIDTH, 6);
    const size = boardPixelSize(10, 8);
    expect(size.width).toBeCloseTo(10 * HEX_WIDTH + HEX_WIDTH / 2 + 52, 6);
    expect(size.height).toBeCloseTo(
      7 * HEX_ROW_SPACING + HEX_RADIUS * 2 + 52,
      6,
    );
  });

  test("six hex neighbours are adjacent on both row parities", () => {
    expect(neighbors(2, 2, 6, 6)).toEqual([
      { x: 2, y: 1 },
      { x: 3, y: 2 },
      { x: 2, y: 3 },
      { x: 1, y: 3 },
      { x: 1, y: 2 },
      { x: 1, y: 1 },
    ]);
    expect(neighbors(2, 3, 6, 6)).toEqual([
      { x: 3, y: 2 },
      { x: 3, y: 3 },
      { x: 3, y: 4 },
      { x: 2, y: 4 },
      { x: 1, y: 3 },
      { x: 2, y: 2 },
    ]);
    expect(neighbors(0, 0, 6, 6)).toEqual([
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ]);
    expect(isPlayableCell(0, 0, 6, 6)).toBe(true);
    expect(isPlayableCell(-1, 0, 6, 6)).toBe(false);
    expect(isPlayableCell(0.5, 1, 6, 6)).toBe(false);
    expect(isPlayableCell(6, 0, 6, 6)).toBe(false);
  });

  test("hex distance counts honeycomb steps", () => {
    expect(hexDistance({ x: 0, y: 0 }, { x: 1, y: 0 })).toBe(1);
    expect(hexDistance({ x: 0, y: 0 }, { x: 0, y: 1 })).toBe(1);
    expect(hexDistance({ x: 0, y: 0 }, { x: 1, y: 1 })).toBe(2);
    expect(hexDistance({ x: 2, y: 3 }, { x: 4, y: 3 })).toBe(2);
  });
});
