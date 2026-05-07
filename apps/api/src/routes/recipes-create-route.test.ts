import { describe, expect, test } from "bun:test";
import { recipesCreateRoute } from "@/routes/recipes-create-route";

describe("POST /recipes", () => {
  test("route is registered at POST /recipes", () => {
    expect(recipesCreateRoute.method).toBe("POST");
    expect(recipesCreateRoute.path).toBe("/recipes");
  });
});
