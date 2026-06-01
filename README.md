# WebGPU Game of Life

128×128 toroidal Conway on the GPU. **WGSL** runs the rules and drawing; **TypeScript** sets up pipelines, ping-pongs buffers, and schedules passes. CPU logic in `rules.ts` is test-only.

```sh
bun install && bun run dev   # WebGPU browser required
bun run check                  # typecheck, lint, test
```

## How it fits together

```mermaid
flowchart TB
  subgraph ts["TypeScript"]
    CFG["simulation-config.ts"]
    SH["shader.ts ← life.wgsl"]
    SIM["run-simulation.ts"]
    CFG --> SH --> SIM
  end

  subgraph gpu["GPU each frame"]
    COMP["computeMain → next[]"]
    REN["fragmentMain ← current[]"]
    COMP -->|swap buffers| REN
  end

  SIM --> COMP
  SIM --> REN
```

One shader module, two pipelines (compute + render), two storage buffers that swap roles each generation.

## WGSL (`life.wgsl`)

Shared `@group(0)` bindings:

- **0** — `uniform`: grid size + generation (glow in fragment)
- **1** — `storage` read `current`: cell state (`0` / `1`)
- **2** — `storage` write `next`: compute output only

| Entry point | Does |
|-------------|------|
| `computeMain` | 8 neighbours on a torus → B3/S23 into `next` |
| `vertexMain` | Full-screen triangle |
| `fragmentMain` | Reads `current`; grid lines + colour |

`WORKGROUP_SIZE` lives in `simulation-config.ts` only; `shader.ts` injects it into `{{WORKGROUP_SIZE}}` in the template before `createShaderModule`.

## TypeScript (`run-simulation.ts`)

**Setup** — adapter/device, one `GPUShaderModule`, matching bind layout, compute + render pipelines, two cell buffers + uniform, two pre-built bind groups (read/write swapped).

**Ping-pong** — index `current` picks `bindGroups[current]`. After `step()`, flip `current = 1 - current` so the new grid is what compute reads and render displays.

**Loop** (each `requestAnimationFrame`):

1. If playing and interval elapsed → compute dispatch, swap, bump `generation` in the uniform.
2. Render pass → canvas (always uses settled `current`).
3. Pointer → `writeBuffer` into the active cell buffer (no compute).

Uniform from TS: `Float32Array([GRID_SIZE, GRID_SIZE, generation, 0])` — matches WGSL `Uniforms`.

## Files worth opening

`life.wgsl` · `shader.ts` · `simulation-config.ts` · `run-simulation.ts` · `rules.ts` (tests)

Repo conventions: [AGENTS.md](./AGENTS.md)
