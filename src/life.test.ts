import { describe, expect, test } from "bun:test";

import { nextCellState, torusIndex } from "./rules";

describe("torusIndex", () => {
  test("wraps coordinates around the grid", () => {
    expect(torusIndex(-1, 0, 8)).toBe(7);
    expect(torusIndex(8, 0, 8)).toBe(0);
    expect(torusIndex(0, -1, 8)).toBe(56);
    expect(torusIndex(0, 8, 8)).toBe(0);
  });
});

describe("nextCellState", () => {
  test("keeps live cells with two or three neighbours", () => {
    expect(nextCellState(1, 2)).toBe(1);
    expect(nextCellState(1, 3)).toBe(1);
  });

  test("births dead cells with three neighbours", () => {
    expect(nextCellState(0, 3)).toBe(1);
  });

  test("kills cells outside the survival rules", () => {
    expect(nextCellState(1, 1)).toBe(0);
    expect(nextCellState(1, 4)).toBe(0);
    expect(nextCellState(0, 2)).toBe(0);
  });
});
