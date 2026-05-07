import { describe, expect, test } from "bun:test";
import { createTreeWithEmptyWorkspace } from "@nx/devkit/testing";

import { actionGenerator } from "@repo/generators/action/generator";

describe("action generator", () => {
  test("creates action files for a domain package", async () => {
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

    await actionGenerator(tree, {
      domain: "projects",
      name: "archive-project",
    });

    expect(tree.exists("packages/projects/actions/archive-project.ts")).toBe(true);
    expect(tree.exists("packages/projects/contracts/archive-project-result.ts")).toBe(true);
    expect(tree.exists("packages/projects/tests/archive-project.test.ts")).toBe(true);

    const generatedAction = tree.read("packages/projects/actions/archive-project.ts", "utf8") ?? "";
    const generatedTest =
      tree.read("packages/projects/tests/archive-project.test.ts", "utf8") ?? "";

    expect(generatedAction).not.toContain("createDatabaseClient");
    expect(generatedAction).not.toContain("@repo/database");
    expect(generatedTest).toContain("BDD: Given the archive-project action scaffold");

    expect(
      JSON.parse(tree.read("packages/projects/package.json", "utf8") ?? "{}"),
    ).not.toHaveProperty("exports");
  });
});
