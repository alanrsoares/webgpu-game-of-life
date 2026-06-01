import { describe, expect, test } from "bun:test";
import { lifeShader } from "./shader.ts";
import { WORKGROUP_SIZE } from "./simulation-config.ts";

describe("lifeShader", () => {
  test("injects workgroup size from simulation-config", () => {
    expect(lifeShader).toContain(
      `@workgroup_size(${WORKGROUP_SIZE}, ${WORKGROUP_SIZE})`,
    );
    expect(lifeShader).not.toContain("{{WORKGROUP_SIZE}}");
  });
});
