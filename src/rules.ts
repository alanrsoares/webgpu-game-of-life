import { match } from "@onrails/pattern";

export const torusIndex = (x: number, y: number, size: number) => {
  const wrappedX = (x + size) % size;
  const wrappedY = (y + size) % size;
  return wrappedY * size + wrappedX;
};

export const nextCellState = (alive: 0 | 1, neighbours: number): 0 | 1 =>
  match(alive)
    .with(1, () => (neighbours === 2 || neighbours === 3 ? 1 : 0) as 0 | 1)
    .with(0, () => (neighbours === 3 ? 1 : 0) as 0 | 1)
    .exhaustive();
