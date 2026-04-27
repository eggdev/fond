import { spawnSync } from "node:child_process";

const branchName =
  process.env.BRANCH_NAME?.trim() ||
  spawnSync("git", ["branch", "--show-current"], {
    encoding: "utf8",
  }).stdout.trim();

if (!branchName) {
  console.warn("Skipping branch name enforcement for detached HEAD.");
  process.exit(0);
}

const permanentBranches = new Set(["develop", "main", "master", "trunk"]);
const automationPrefixes = ["changeset-release/", "dependabot/", "renovate/"];
const allowedWorkBranchPattern =
  /^(build|chore|ci|docs|feat|fix|hotfix|perf|refactor|release|revert|style|test)\/[a-z0-9][a-z0-9._-]*$/;

const isAllowed =
  permanentBranches.has(branchName) ||
  automationPrefixes.some((prefix) => branchName.startsWith(prefix)) ||
  allowedWorkBranchPattern.test(branchName);

if (isAllowed) {
  process.exit(0);
}

console.error(`Invalid branch name: ${branchName}`);
console.error("");
console.error("Allowed permanent branches:");
console.error("- main");
console.error("- master");
console.error("- trunk");
console.error("- develop");
console.error("");
console.error("Allowed work branch pattern:");
console.error("- <type>/<short-description>");
console.error("");
console.error("Allowed types:");
console.error(
  "- build, chore, ci, docs, feat, fix, hotfix, perf, refactor, release, revert, style, test",
);
console.error("");
console.error("Examples:");
console.error("- feat/action-registry");
console.error("- fix/api-problem-response");
console.error("- docs/local-development");

process.exit(1);
