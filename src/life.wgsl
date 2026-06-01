// WORKGROUP_SIZE is injected from simulation-config.ts at bundle time.

struct Uniforms {
  grid: vec2f,
  generation: f32,
  _pad: f32,
}

@group(0) @binding(0) var<uniform> uniforms: Uniforms;
@group(0) @binding(1) var<storage, read> current: array<u32>;
@group(0) @binding(2) var<storage, read_write> next: array<u32>;

fn indexOf(cell: vec2u) -> u32 {
  let x = cell.x % u32(uniforms.grid.x);
  let y = cell.y % u32(uniforms.grid.y);
  return y * u32(uniforms.grid.x) + x;
}

fn wrappedCell(cell: vec2i) -> vec2u {
  let width = i32(uniforms.grid.x);
  let height = i32(uniforms.grid.y);
  let x = (cell.x + width) % width;
  let y = (cell.y + height) % height;
  return vec2u(u32(x), u32(y));
}

@compute @workgroup_size({{WORKGROUP_SIZE}}, {{WORKGROUP_SIZE}})
fn computeMain(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u32(uniforms.grid.x) || id.y >= u32(uniforms.grid.y)) {
    return;
  }

  let cell = vec2i(i32(id.x), i32(id.y));
  var neighbours = 0u;

  for (var dy = -1; dy <= 1; dy = dy + 1) {
    for (var dx = -1; dx <= 1; dx = dx + 1) {
      if (dx == 0 && dy == 0) {
        continue;
      }
      neighbours = neighbours + current[indexOf(wrappedCell(cell + vec2i(dx, dy)))];
    }
  }

  let alive = current[indexOf(id.xy)] == 1u;
  let survives = alive && (neighbours == 2u || neighbours == 3u);
  let born = !alive && neighbours == 3u;
  next[indexOf(id.xy)] = select(0u, 1u, survives || born);
}

struct VertexOut {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
}

@vertex
fn vertexMain(@builtin(vertex_index) index: u32) -> VertexOut {
  var positions = array<vec2f, 6>(
    vec2f(-1.0, -1.0),
    vec2f( 1.0, -1.0),
    vec2f(-1.0,  1.0),
    vec2f(-1.0,  1.0),
    vec2f( 1.0, -1.0),
    vec2f( 1.0,  1.0),
  );

  let position = positions[index];
  var out: VertexOut;
  out.position = vec4f(position, 0.0, 1.0);
  out.uv = position * 0.5 + vec2f(0.5);
  out.uv.y = 1.0 - out.uv.y;
  return out;
}

@fragment
fn fragmentMain(in: VertexOut) -> @location(0) vec4f {
  let grid = uniforms.grid;
  let cell = vec2u(min(floor(in.uv * grid), grid - vec2f(1.0)));
  let alive = current[indexOf(cell)] == 1u;
  let local = fract(in.uv * grid);
  let line = step(local.x, 0.035) + step(local.y, 0.035);
  let glow = 0.5 + 0.5 * sin((f32(cell.x + cell.y) * 0.09) + uniforms.generation * 0.018);
  let live = mix(vec3f(0.33, 0.87, 0.74), vec3f(0.58, 0.38, 1.0), glow);
  let dead = vec3f(0.045, 0.041, 0.033);
  let gridLine = vec3f(0.18, 0.14, 0.1) * min(line, 1.0);
  let color = select(dead + gridLine, live, alive);
  return vec4f(color, 1.0);
}
