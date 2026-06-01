import { errAsync, okAsync, type ResultAsync } from "@onrails/result";
import type { AppError } from "./boundary.ts";
import { fromPromise } from "./boundary.ts";

type BunBuildOutput = Awaited<ReturnType<typeof Bun.build>>;

export const buildFailureMessage = (result: BunBuildOutput): string =>
  result.logs.map((log) => log.message).join("\n");

const firstBuildOutput = (
  result: BunBuildOutput,
  label: string,
): ResultAsync<Blob, AppError> => {
  if (!result.success) {
    return errAsync(new Error(buildFailureMessage(result)));
  }

  const output = result.outputs[0];
  return output
    ? okAsync(output)
    : errAsync(new Error(`${label} produced no output`));
};

export const runBuild = (
  options: Parameters<typeof Bun.build>[0],
  label: string,
): ResultAsync<Blob, AppError> =>
  fromPromise(Bun.build(options)).andThen((result) =>
    firstBuildOutput(result, label),
  );
