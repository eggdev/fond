import { describe, expect, test } from "bun:test";
import { createTreeWithEmptyWorkspace } from "@nx/devkit/testing";

import { eventGenerator } from "@repo/generators/event/generator";

describe("event generator", () => {
  test("creates an event file and behavior test for a domain package", async () => {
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

    await eventGenerator(tree, {
      domain: "projects",
      name: "project-archived",
    });

    expect(tree.exists("packages/projects/events/project-archived.ts")).toBe(true);
    expect(tree.exists("packages/projects/tests/project-archived.test.ts")).toBe(true);

    expect(
      JSON.parse(tree.read("packages/projects/package.json", "utf8") ?? "{}"),
    ).not.toHaveProperty("exports");
  });
});
