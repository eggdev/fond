import { describe, expect, test } from "bun:test";
import { createTreeWithEmptyWorkspace } from "@nx/devkit/testing";

import { apiRouteGenerator } from "@repo/generators/api-route/generator";

describe("api-route generator", () => {
  test("creates a domain action plus route-local params, query, body, and input definition files", async () => {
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

    tree.write(
      "apps/api/package.json",
      JSON.stringify({
        name: "@repo/api",
        nx: {
          tags: ["kind:app", "exposure:public"],
        },
      }),
    );

    tree.write(
      "apps/api/src/routes/routes.ts",
      'import type { ApiRoute } from "@/contracts/api-route";\n\nexport const apiRoutes: readonly ApiRoute[] = [];\n',
    );

    await apiRouteGenerator(tree, {
      domain: "projects",
      name: "archive-project",
      path: "/projects/:projectId/archive",
    });

    expect(tree.exists("packages/projects/actions/archive-project.ts")).toBe(true);
    expect(tree.exists("packages/projects/contracts/archive-project-input.ts")).toBe(true);
    expect(tree.exists("packages/projects/contracts/archive-project-result.ts")).toBe(true);
    expect(tree.exists("packages/projects/tests/archive-project.test.ts")).toBe(true);
    expect(tree.exists("apps/api/src/routes/projects-archive-project-body.ts")).toBe(true);
    expect(tree.exists("apps/api/src/routes/projects-archive-project-input.ts")).toBe(true);
    expect(tree.exists("apps/api/src/routes/projects-archive-project-params.ts")).toBe(true);
    expect(tree.exists("apps/api/src/routes/projects-archive-project-query.ts")).toBe(true);
    expect(tree.exists("apps/api/src/routes/projects-archive-project-route.ts")).toBe(true);
    expect(tree.exists("apps/api/src/routes/projects-archive-project-route.test.ts")).toBe(true);

    expect(tree.read("apps/api/src/routes/routes.ts", "utf8")).toBe(
      'import type { ApiRoute } from "@/contracts/api-route";\n' +
        'import { projectsArchiveProjectRoute } from "@/routes/projects-archive-project-route";\n' +
        "\n" +
        "export const apiRoutes: readonly ApiRoute[] = [projectsArchiveProjectRoute];\n",
    );

    expect(
      JSON.parse(tree.read("packages/projects/package.json", "utf8") ?? "{}"),
    ).not.toHaveProperty("exports");

    expect(tree.read("apps/api/src/routes/projects-archive-project-route.ts", "utf8")).toContain(
      'path: "/projects/:projectId/archive"',
    );
    expect(
      tree.read("apps/api/src/routes/projects-archive-project-route.test.ts", "utf8"),
    ).toContain('"/projects/projectId-test/archive"');
  });
});
