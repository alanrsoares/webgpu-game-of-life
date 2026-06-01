# webgpu-game-of-life

Conway's Game of Life on WebGPU (Bun dev server + static build).

## Stack

- **Runtime**: Bun (`bun`, `bun run`, `bun test`, `bunx`)
- **Lint/format**: Biome + `@onrails/biome-plugin`
- **Types**: TypeScript strict, `bun-types`, `@webgpu/types`
- **Errors**: `@onrails/result` `Result` / `ResultAsync` at IO and setup boundaries; throws only inside boundary wrappers (`ResultAsync.fromPromise`, `tryAsync`)
- **Validation**: Zod for env/config at server boundary
- **Branching**: `@onrails/pattern` with `.exhaustive()` on owned unions in domain code
- **Tests**: `bun:test` under `src/**/*.test.ts`

## Scripts

| Script | Purpose |
|--------|---------|
| `bun run dev` | Hot dev server |
| `bun run build` | Production `dist/` |
| `bun run check` | typecheck → lint → test |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run lint` | `biome check .` |
| `bun run test` | `bun test` |

## Layout

- `src/rules.ts` — pure grid rules (CPU reference + tests)
- `src/dom.ts` — DOM binding (`pipe` + `combineTuple` + `map`)
- `src/boundary.ts` — shared `ResultAsync` helpers
- `src/bun-build.ts` — reusable `runBuild` for `Bun.build` → `ResultAsync<Blob>`
- `src/start-app.ts` — `fromResult(bindDom()).andThen(runSimulation)` (layer-1 railway)
- `src/life.wgsl` — compute + render shader
- `src/simulation-config.ts` — `GRID_SIZE`, `WORKGROUP_SIZE`, `RANDOM_DENSITY` (single source for workgroup)
- `src/shader.ts` — WGSL template import + `{{WORKGROUP_SIZE}}` substitution
- `src/run-simulation.ts` — WebGPU simulation
- `src/main.ts` — browser entry (`startApp().match(...)`)
- `bundle-css.ts`, `build.ts`, `server.ts` — Bun bundler / dev server

## Composition (`@onrails/result`)

Follow the onrails `result-composition` skill (see `~/dev/onrails/.claude/skills/result-composition/`):

| Steps | Tool |
|-------|------|
| 1–2 transforms | data-first `map(r, fn)` / `flatMap` |
| 3+ from a value | `pipe(value, map(fn), flatMap(g), …)` |
| Reusable fn | `flow(...)` from `@onrails/result/pipe` |
| 4+ named service steps | `Railway.*` (not used in this repo yet) |

`build.ts` uses `pipe` with embedded `ResultAsync.andThen` steps where async boundaries are value-first.

## Conventions

- Relative imports use `.ts` extensions where the runtime expects them.
- Lift sync `Result` into async with `fromResult` from `@onrails/result/interop`.
- No `any`, no `@ts-ignore` without an inline reason.
- Prefer `ResultAsync` over `Promise<Result<...>>`.
- Keep `main.ts` UI/WebGPU code; keep pure logic in `rules.ts`.
