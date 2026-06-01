# WebGPU Game of Life

Conway's Game of Life on a 128×128 toroidal grid, simulated on the GPU. TypeScript in `run-simulation.ts` sets up WebGPU resources and schedules work; the rules and visuals live in `life.wgsl`.

## Run

```sh
bun install
bun run dev
```

Open the URL in a WebGPU-capable browser. `bun run build` writes static files to `dist/`; `bun run check` runs typecheck, lint, and tests.

---

## Architecture

The runtime story is **one WGSL module, two pipelines, ping-pong storage buffers**. TypeScript never runs Conway's rules in the hot path — it only uploads seeds, dispatches compute, swaps which buffer is “current”, and draws.

CPU reference logic in `rules.ts` exists for unit tests only.

### WGSL module (`life.wgsl`)

A single shader module exposes three entry points that share `@group(0)` bindings:

| Binding | Type | Visibility | Role |
|---------|------|------------|------|
| 0 | `uniform` `Uniforms` | compute + fragment | `grid` (vec2f), `generation` (f32) |
| 1 | `storage` read `current` | compute + fragment | Cell state read buffer |
| 2 | `storage` read_write `next` | compute only | Next generation write buffer |

```mermaid
flowchart LR
  subgraph wgsl["life.wgsl"]
    U["Uniforms<br/>grid, generation"]
    C["current[]<br/>u32 alive/dead"]
    N["next[]<br/>compute writes"]
    U --- BG["@group(0)"]
    C --- BG
    N --- BG
    BG --> CM["computeMain<br/>B3/S23 + torus"]
    BG --> VM["vertexMain<br/>fullscreen tri"]
    BG --> FM["fragmentMain<br/>colour + grid lines"]
    VM --> FM
  end
```

**`computeMain`** — Each invocation handles one cell. `indexOf` / `wrappedCell` implement toroidal addressing. An 8-neighbour loop (skipping the centre) counts live neighbours; Conway rules write into `next`.

**`vertexMain` / `fragmentMain`** — A six-vertex full-screen triangle. Fragment UVs map to grid coordinates; the shader reads `current` (not `next`) so the display always shows the settled generation. `generation` drives a subtle per-cell glow via `sin`.

`WORKGROUP_SIZE` is not written literally in the `.wgsl` file. `simulation-config.ts` owns the value; `shader.ts` substitutes `{{WORKGROUP_SIZE}}` into the template before `createShaderModule`.

### TypeScript orchestration

```mermaid
flowchart TB
  config["simulation-config.ts<br/>GRID_SIZE, WORKGROUP_SIZE"]
  template["life.wgsl template"]
  shader["shader.ts<br/>import + substitute"]
  sim["run-simulation.ts"]

  config --> shader
  template --> shader
  shader -->|lifeShader string| sim

  sim --> init["createShaderModule<br/>compute + render pipelines"]
  sim --> buf["2× storage buffers<br/>1× uniform"]
  sim --> bg["2× bind groups<br/>swap read/write"]
  sim --> loop["requestAnimationFrame loop"]
```

**Setup** (`run-simulation.ts`):

1. Request adapter/device and configure the canvas `webgpu` context.
2. Build one `GPUShaderModule` from `lifeShader`.
3. Define a bind group layout matching the WGSL bindings (uniform visible to compute and fragment; `next` only on compute).
4. Create **compute** and **render** pipelines sharing that layout.
5. Allocate two equal-sized storage buffers and one uniform buffer.
6. Pre-build **two bind groups** that differ only by which buffer is `current` vs `next`:

```text
bindGroups[0]:  current = buffers[0],  next = buffers[1]
bindGroups[1]:  current = buffers[1],  next = buffers[0]
```

A CPU-side index `current ∈ {0, 1}` selects the active bind group. After each compute dispatch, TypeScript flips `current = 1 - current` so the freshly written buffer becomes the read source for the next step and for rendering.

**Per-frame loop**:

```mermaid
sequenceDiagram
  participant TS as run-simulation.ts
  participant Q as GPUQueue
  participant Compute as computeMain
  participant Render as vertexMain + fragmentMain

  Note over TS: bindGroups[current] → read current, write next

  alt timer elapsed and playing
    TS->>Q: compute pass + dispatch(GRID/8, GRID/8)
    Q->>Compute: update next[]
    TS->>TS: current = 1 - current
    TS->>Q: writeBuffer(uniforms.generation++)
  end

  TS->>Q: render pass, bindGroups[current]
  Q->>Render: draw(6) → swapchain texture

  Note over TS,Q: pointer → writeBuffer(current cell only)
```

- **`step()`** — Encode one compute pass, submit, swap ping-pong index, bump `generation`, refresh the uniform.
- **`render()`** — Encode a render pass targeting the swapchain texture; uses the **post-swap** `current` bind group so the image matches the latest settled grid.
- **`loadCells` / painting** — `queue.writeBuffer` patches individual cells in whichever buffer is currently “current” without running compute.

Uniform layout written from TypeScript:

```ts
new Float32Array([GRID_SIZE, GRID_SIZE, generation, 0])
```

That mirrors `Uniforms` in WGSL (`vec2f` grid + `f32` generation + padding).

### Constants kept in sync

| Constant | TS | WGSL |
|----------|----|------|
| Grid width/height | `GRID_SIZE` in uniform + dispatch bounds | `uniforms.grid`, early exit in `computeMain` |
| Workgroup edge | `WORKGROUP_SIZE` → template injection | `@workgroup_size(N, N)` |
| Dispatch count | `ceil(GRID_SIZE / WORKGROUP_SIZE)`² | one thread per cell (with bounds guard) |

`simulation-config.ts` asserts `GRID_SIZE % WORKGROUP_SIZE === 0` so dispatch tiles align with the grid.

### Entry path

`start-app.ts` binds required DOM nodes, then calls `runSimulation`. `main.ts` only forwards errors to the status element. None of that touches the GPU pipeline after setup — controls (play, step, speed, paint) are wired inside `run-simulation.ts` against the same buffers and uniform.

---

## Related files

| File | Role |
|------|------|
| `src/life.wgsl` | Shader source (template) |
| `src/shader.ts` | Bundle-time WGSL load + workgroup substitution |
| `src/simulation-config.ts` | `GRID_SIZE`, `WORKGROUP_SIZE`, `RANDOM_DENSITY` |
| `src/run-simulation.ts` | Pipelines, bind groups, frame loop, input |
| `src/rules.ts` | CPU B3/S23 reference for tests |

See [AGENTS.md](./AGENTS.md) for repo conventions.
