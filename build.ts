import { mkdir } from "node:fs/promises";
import { pipe, type ResultAsync } from "@onrails/result";
import { bundleStyles } from "./bundle-css.ts";
import type { AppError } from "./src/boundary.ts";
import { fromPromise } from "./src/boundary.ts";
import { runBuild } from "./src/bun-build.ts";

type DistAssets = {
  js: Blob;
  css: Blob;
};

const pairWithCss = (js: Blob): ResultAsync<DistAssets, AppError> =>
  bundleStyles(true).map((css) => ({ js, css }));

const writeDist = ({ js, css }: DistAssets): ResultAsync<void, AppError> =>
  fromPromise(
    (async () => {
      await mkdir("dist", { recursive: true });
      await Bun.write("dist/main.js", js);
      await Bun.write("dist/index.html", await Bun.file("index.html").text());
      await Bun.write("dist/styles.css", css);
    })(),
  );

const buildApp = (): ResultAsync<void, AppError> =>
  pipe(
    runBuild(
      {
        entrypoints: ["src/main.ts"],
        target: "browser",
        minify: true,
      },
      "App bundle",
    ),
    (jsBundle) => jsBundle.andThen(pairWithCss),
    (assets) => assets.andThen(writeDist),
  );

await buildApp().match(
  () => undefined,
  (error) => {
    console.error(error.message);
    process.exit(1);
  },
);
