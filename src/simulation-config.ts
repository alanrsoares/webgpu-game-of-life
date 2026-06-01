export const GRID_SIZE = 128;
export const WORKGROUP_SIZE = 8;
export const RANDOM_DENSITY = 0.34;

if (GRID_SIZE % WORKGROUP_SIZE !== 0) {
  throw new Error("GRID_SIZE must be divisible by WORKGROUP_SIZE");
}
