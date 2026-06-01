import type { DomRefs } from "./dom.ts";
import { lifeShader, WORKGROUP_SIZE } from "./shader.ts";
import { GRID_SIZE, RANDOM_DENSITY } from "./simulation-config.ts";
import { readNavigatorGpu, readWebGpuContext } from "./webgpu-env.ts";

const createSeed = () => {
  const cells = new Uint32Array(GRID_SIZE * GRID_SIZE);
  for (let index = 0; index < cells.length; index += 1) {
    cells[index] = Math.random() < RANDOM_DENSITY ? 1 : 0;
  }
  return cells;
};

const resizeCanvas = (canvas: HTMLCanvasElement, device: GPUDevice) => {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const displaySize = Math.min(rect.width, rect.height);
  const rawSize = Math.max(GRID_SIZE, Math.round(displaySize * dpr));
  const size = Math.max(GRID_SIZE, Math.round(rawSize / GRID_SIZE) * GRID_SIZE);
  if (canvas.width === size && canvas.height === size) return;
  canvas.width = size;
  canvas.height = size;
  device.queue.submit([]);
};

const cellFromPointer = (canvas: HTMLCanvasElement, event: PointerEvent) => {
  const rect = canvas.getBoundingClientRect();
  const side = Math.min(rect.width, rect.height);
  const left = rect.left + (rect.width - side) / 2;
  const top = rect.top + (rect.height - side) / 2;
  const x = Math.max(
    0,
    Math.min(
      GRID_SIZE - 1,
      Math.floor(((event.clientX - left) / side) * GRID_SIZE),
    ),
  );
  const y = Math.max(
    0,
    Math.min(
      GRID_SIZE - 1,
      Math.floor(((event.clientY - top) / side) * GRID_SIZE),
    ),
  );
  return y * GRID_SIZE + x;
};

export const runSimulation = async (dom: DomRefs): Promise<void> => {
  const {
    canvas,
    statusEl,
    playButton,
    stepButton,
    randomizeButton,
    clearButton,
    speedInput,
    generationEl,
    gridSizeEl,
  } = dom;

  const setStatus = (message: string, ready = false) => {
    statusEl.textContent = message;
    statusEl.dataset.ready = String(ready);
  };

  const getStepDelay = () => {
    const min = Number(speedInput.min);
    const max = Number(speedInput.max);
    const value = Number(speedInput.value);
    return max + min - value;
  };

  gridSizeEl.textContent = `${GRID_SIZE} x ${GRID_SIZE}`;

  const gpu = readNavigatorGpu();
  if (!gpu) {
    setStatus("WebGPU is not available in this browser.");
    playButton.disabled = true;
    stepButton.disabled = true;
    randomizeButton.disabled = true;
    clearButton.disabled = true;
    return;
  }

  const adapter = await gpu.requestAdapter();
  if (!adapter) {
    setStatus("No compatible GPU adapter was found.");
    return;
  }

  const device = await adapter.requestDevice();
  const context = readWebGpuContext(canvas);
  if (!context) {
    setStatus("Could not create a WebGPU canvas context.");
    return;
  }

  const format = gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: "opaque" });

  const module = device.createShaderModule({ code: lifeShader });
  const bindGroupLayout = device.createBindGroupLayout({
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.COMPUTE | GPUShaderStage.FRAGMENT,
        buffer: { type: "uniform" },
      },
      {
        binding: 1,
        visibility: GPUShaderStage.COMPUTE | GPUShaderStage.FRAGMENT,
        buffer: { type: "read-only-storage" },
      },
      {
        binding: 2,
        visibility: GPUShaderStage.COMPUTE,
        buffer: { type: "storage" },
      },
    ],
  });

  const pipelineLayout = device.createPipelineLayout({
    bindGroupLayouts: [bindGroupLayout],
  });
  const computePipeline = device.createComputePipeline({
    layout: pipelineLayout,
    compute: { module, entryPoint: "computeMain" },
  });
  const renderPipeline = device.createRenderPipeline({
    layout: pipelineLayout,
    vertex: { module, entryPoint: "vertexMain" },
    fragment: { module, entryPoint: "fragmentMain", targets: [{ format }] },
    primitive: { topology: "triangle-list" },
  });

  const cellBytes = GRID_SIZE * GRID_SIZE * Uint32Array.BYTES_PER_ELEMENT;
  const buffers = [0, 1].map(() =>
    device.createBuffer({
      size: cellBytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    }),
  );
  const uniformBuffer = device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  let current = 0;
  let generation = 0;
  let playing = true;
  let lastStep = 0;
  let stepMs = getStepDelay();
  let paintValue: 0 | 1 = 1;

  const bindGroups = [
    device.createBindGroup({
      layout: bindGroupLayout,
      entries: [
        { binding: 0, resource: { buffer: uniformBuffer } },
        { binding: 1, resource: { buffer: buffers[0] } },
        { binding: 2, resource: { buffer: buffers[1] } },
      ],
    }),
    device.createBindGroup({
      layout: bindGroupLayout,
      entries: [
        { binding: 0, resource: { buffer: uniformBuffer } },
        { binding: 1, resource: { buffer: buffers[1] } },
        { binding: 2, resource: { buffer: buffers[0] } },
      ],
    }),
  ];

  const writeUniforms = () => {
    device.queue.writeBuffer(
      uniformBuffer,
      0,
      new Float32Array([GRID_SIZE, GRID_SIZE, generation, 0]),
    );
  };

  const loadCells = (cells: Uint32Array) => {
    device.queue.writeBuffer(buffers[current], 0, cells);
    generation = 0;
    generationEl.textContent = String(generation);
    writeUniforms();
  };

  const step = () => {
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(computePipeline);
    pass.setBindGroup(0, bindGroups[current]);
    pass.dispatchWorkgroups(
      Math.ceil(GRID_SIZE / WORKGROUP_SIZE),
      Math.ceil(GRID_SIZE / WORKGROUP_SIZE),
    );
    pass.end();
    device.queue.submit([encoder.finish()]);
    current = 1 - current;
    generation += 1;
    generationEl.textContent = String(generation);
    writeUniforms();
  };

  const render = () => {
    resizeCanvas(canvas, device);
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: context.getCurrentTexture().createView(),
          clearValue: { r: 0.02, g: 0.018, b: 0.014, a: 1 },
          loadOp: "clear",
          storeOp: "store",
        },
      ],
    });
    pass.setPipeline(renderPipeline);
    pass.setBindGroup(0, bindGroups[current]);
    pass.draw(6);
    pass.end();
    device.queue.submit([encoder.finish()]);
  };

  const frame = (time: number) => {
    if (playing && time - lastStep >= stepMs) {
      step();
      lastStep = time;
    }
    render();
    requestAnimationFrame(frame);
  };

  const writeCell = (event: PointerEvent) => {
    const index = cellFromPointer(canvas, event);
    device.queue.writeBuffer(
      buffers[current],
      index * Uint32Array.BYTES_PER_ELEMENT,
      new Uint32Array([paintValue]),
    );
    render();
  };

  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    paintValue = event.shiftKey || event.button === 2 ? 0 : 1;
    writeCell(event);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.buttons !== 1) return;
    writeCell(event);
  });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  window.addEventListener("resize", () => render());

  playButton.addEventListener("click", () => {
    playing = !playing;
    playButton.textContent = playing ? "Pause" : "Play";
  });
  stepButton.addEventListener("click", () => {
    playing = false;
    playButton.textContent = "Play";
    step();
    render();
  });
  randomizeButton.addEventListener("click", () => {
    loadCells(createSeed());
    render();
  });
  clearButton.addEventListener("click", () => {
    loadCells(new Uint32Array(GRID_SIZE * GRID_SIZE));
    render();
  });
  speedInput.addEventListener("input", () => {
    stepMs = getStepDelay();
  });

  loadCells(createSeed());
  setStatus("WebGPU pipeline ready.", true);
  requestAnimationFrame(frame);
};
