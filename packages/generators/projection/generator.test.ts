import { describe, expect, test } from "bun:test";
import { createTreeWithEmptyWorkspace } from "@nx/devkit/testing";

import { projectionGenerator } from "@repo/generators/projection/generator";

describe("projection generator", () => {
  test("creates a projection file, view contract, and behavior test", async () => {
    const tree = createTreeWithEmptyWorkspace();

    tree.write(
      "packages/projects/package.json",
      JSON.stringify({
        name: "@repo/projects",
        nx: {
          tags: ["kind:domain", "exposure:public"],
        },
      }),
    );

    await projectionGenerator(tree, {
      domain: "projects",
      name: "project-summary",
    });

    expect(tree.exists("packages/projects/projections/project-summary.ts")).toBe(true);
    expect(tree.exists("packages/projects/contracts/project-summary-view.ts")).toBe(true);
    expect(tree.exists("packages/projects/tests/project-summary.test.ts")).toBe(true);

    expect(
      JSON.parse(tree.read("packages/projects/package.json", "utf8") ?? "{}"),
    ).not.toHaveProperty("exports");
  });
});
