import { ResultAsync } from "@onrails/result";

export type AppError = Error;

export const toAppError = (cause: unknown): AppError =>
  cause instanceof Error ? cause : new Error(String(cause));

export const fromPromise = <T>(promise: Promise<T>): ResultAsync<T, AppError> =>
  ResultAsync.fromPromise(promise, toAppError);
