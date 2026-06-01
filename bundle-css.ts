import type { ResultAsync } from "@onrails/result";
import type { AppError } from "./src/boundary.ts";
import { runBuild } from "./src/bun-build.ts";

export const bundleStyles = (minify = false): ResultAsync<Blob, AppError> =>
  runBuild(
    {
      entrypoints: ["src/styles.css"],
      minify,
    },
    "CSS bundle",
  );
