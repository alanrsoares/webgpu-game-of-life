import lifeShaderTemplate from "./life.wgsl" with { type: "text" };
import { WORKGROUP_SIZE } from "./simulation-config.ts";

const WORKGROUP_PLACEHOLDER = "{{WORKGROUP_SIZE}}";

export const lifeShader = lifeShaderTemplate.replaceAll(
  WORKGROUP_PLACEHOLDER,
  String(WORKGROUP_SIZE),
);

export { WORKGROUP_SIZE } from "./simulation-config.ts";
