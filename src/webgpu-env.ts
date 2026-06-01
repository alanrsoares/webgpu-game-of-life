export const readNavigatorGpu = (): GPU | null => {
  if (!("gpu" in navigator)) return null;
  const { gpu } = navigator;
  return gpu ?? null;
};

export const readWebGpuContext = (
  canvas: HTMLCanvasElement,
): GPUCanvasContext | null => {
  const context = canvas.getContext("webgpu");
  if (!context || !("configure" in context)) return null;
  return context;
};
