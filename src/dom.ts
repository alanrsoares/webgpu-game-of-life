import { combineTuple, err, map, ok, pipe, type Result } from "@onrails/result";
import type { AppError } from "./boundary.ts";

export type DomRefs = {
  canvas: HTMLCanvasElement;
  statusEl: HTMLElement;
  playButton: HTMLButtonElement;
  stepButton: HTMLButtonElement;
  randomizeButton: HTMLButtonElement;
  clearButton: HTMLButtonElement;
  speedInput: HTMLInputElement;
  generationEl: HTMLElement;
  gridSizeEl: HTMLElement;
};

type DomQueryValues = readonly [
  HTMLCanvasElement,
  HTMLElement,
  HTMLButtonElement,
  HTMLButtonElement,
  HTMLButtonElement,
  HTMLButtonElement,
  HTMLInputElement,
  HTMLElement,
  HTMLElement,
];

const query = <T extends Element>(
  selector: string,
  label: string,
): Result<T, AppError> => {
  const node = document.querySelector<T>(selector);
  return node ? ok(node) : err(new Error(`Missing ${label}`));
};

const domQueryResults = () =>
  [
    query<HTMLCanvasElement>("#life", "canvas"),
    query<HTMLElement>("#status", "status"),
    query<HTMLButtonElement>("#play", "play button"),
    query<HTMLButtonElement>("#step", "step button"),
    query<HTMLButtonElement>("#randomize", "randomize button"),
    query<HTMLButtonElement>("#clear", "clear button"),
    query<HTMLInputElement>("#speed", "speed input"),
    query<HTMLElement>("#generation", "generation label"),
    query<HTMLElement>("#gridSize", "grid size label"),
  ] as const;

const toDomRefs = ([
  canvas,
  statusEl,
  playButton,
  stepButton,
  randomizeButton,
  clearButton,
  speedInput,
  generationEl,
  gridSizeEl,
]: DomQueryValues): DomRefs => ({
  canvas,
  statusEl,
  playButton,
  stepButton,
  randomizeButton,
  clearButton,
  speedInput,
  generationEl,
  gridSizeEl,
});

export const bindDom = (): Result<DomRefs, AppError> =>
  pipe(combineTuple(domQueryResults()), map(toDomRefs));
