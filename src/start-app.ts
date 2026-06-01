import type { ResultAsync } from "@onrails/result";
import { fromResult } from "@onrails/result/interop";
import type { AppError } from "./boundary.ts";
import { fromPromise } from "./boundary.ts";
import { bindDom } from "./dom.ts";
import { runSimulation } from "./run-simulation.ts";

export const startApp = (): ResultAsync<void, AppError> =>
  fromResult(bindDom()).andThen((dom) => fromPromise(runSimulation(dom)));
