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

test("denies code-review at max or ultra, namespaced or not", () => {
  for (const args of [
    "max",
    "MAX",
    "  max main...HEAD",
    "ultra",
    "ultra 123",
    "max abc123..HEAD --fix",
    "high max",
    "--fix max main...HEAD",
  ]) {
    assert.equal(decide({ skill: "code-review", args }), "deny", args);
  }
  for (const skill of [
    "/code-review",
    "Code-Review",
    "code-review:code-review",
  ]) {
    assert.equal(decide({ skill, args: "--comment max 123" }), "deny", skill);
  }
});

test("denies code-review whose first word is not a level, which reuses the user's last one", () => {
  for (const args of [
    "",
    "abc123..HEAD",
    "--fix high abc123..HEAD",
    "main...HEAD high",
  ]) {
    assert.equal(decide({ skill: "code-review", args }), "deny", args);
  }
  assert.equal(decide({ skill: "code-review" }), "deny");
  assert.equal(decide({ skill: "/code-review", args: "main...HEAD" }), "deny");
});

test("allows code-review at an explicit level below max, given first", () => {
  for (const args of [
    "low",
    "medium",
    "high",
    "xhigh main...HEAD",
    "high --max-findings all",
  ]) {
    assert.equal(decide({ skill: "code-review", args }), "allow", args);
  }
  assert.equal(decide({ skill: "/Code-Review", args: "high" }), "allow");
});

test("ignores other skills and lets the CI review plugin run without a level", () => {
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
