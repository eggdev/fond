import { describe, expect, test } from "bun:test";
import { createTreeWithEmptyWorkspace } from "@nx/devkit/testing";

import { boundedContextGenerator } from "@repo/generators/bounded-context/generator";

describe("bounded-context generator", () => {
  test("creates a domain package scaffold and registers a tsconfig path alias", async () => {
    const tree = createTreeWithEmptyWorkspace();

    tree.write(
      "tsconfig.json",
      JSON.stringify({
        compilerOptions: {
          paths: {
            "@repo/runtime/*": ["packages/runtime/*"],
          },
        },
      }),
    );

    await boundedContextGenerator(tree, {
      name: "projects",
    });

    expect(tree.exists("packages/projects/package.json")).toBe(true);
    expect(tree.exists("packages/projects/actions/.gitkeep")).toBe(true);
    expect(tree.exists("packages/projects/events/.gitkeep")).toBe(true);
    expect(tree.exists("packages/projects/projections/.gitkeep")).toBe(true);
    expect(tree.exists("packages/projects/queries/.gitkeep")).toBe(true);
    expect(tree.exists("packages/projects/tests/.gitkeep")).toBe(true);

    expect(JSON.parse(tree.read("packages/projects/package.json", "utf8") ?? "{}")).toMatchObject({
      name: "@repo/projects",
      nx: {
        tags: ["kind:domain", "exposure:public"],
      },
    });

    expect(JSON.parse(tree.read("tsconfig.json", "utf8") ?? "{}")).toEqual({
      compilerOptions: {
        paths: {
          "@repo/projects/*": ["packages/projects/*"],
          "@repo/runtime/*": ["packages/runtime/*"],
        },
      },
    });
  });
});
