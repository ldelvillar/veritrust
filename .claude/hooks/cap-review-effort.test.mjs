// Tests of the review effort cap: the real hook fed Skill tool calls on stdin.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const HOOK = fileURLToPath(new URL("./cap-review-effort.mjs", import.meta.url));

function decide(toolInput) {
  const raw =
    typeof toolInput === "string"
      ? toolInput
      : JSON.stringify({ tool_name: "Skill", tool_input: toolInput });
  const result = spawnSync(process.execPath, [HOOK], {
    input: raw,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim()
    ? JSON.parse(result.stdout).hookSpecificOutput.permissionDecision
    : "allow";
}

test("denies code-review at max or ultra, wherever the level sits", () => {
  for (const args of [
    "max",
    "MAX",
    "  max main...HEAD",
    "ultra",
    "ultra 123",
    "max abc123..HEAD --fix",
    "--fix max main...HEAD",
    "--max-findings all max",
    "--comment ultra 123",
  ]) {
    assert.equal(decide({ skill: "code-review", args }), "deny", args);
  }
  assert.equal(decide({ skill: "/code-review", args: "max" }), "deny");
});

test("denies code-review with no level, which reuses the user's last one", () => {
  for (const args of ["", "abc123..HEAD", "--fix main...HEAD"]) {
    assert.equal(decide({ skill: "code-review", args }), "deny", args);
  }
  assert.equal(decide({ skill: "code-review" }), "deny");
});

test("allows code-review at an explicit level below max", () => {
  for (const args of [
    "low",
    "medium",
    "high",
    "xhigh main...HEAD",
    "--fix high abc123..HEAD",
    "high --max-findings all",
  ]) {
    assert.equal(decide({ skill: "code-review", args }), "allow", args);
  }
});

test("ignores other skills, including the CI review plugin", () => {
  assert.equal(decide({ skill: "simplify", args: "max" }), "allow");
  assert.equal(decide({ skill: "my-code-review", args: "max" }), "allow");
  assert.equal(
    decide({ skill: "code-review:code-review", args: "--comment 1" }),
    "allow",
  );
});

test("lets a call it cannot parse through", () => {
  assert.equal(decide("not json"), "allow");
});
