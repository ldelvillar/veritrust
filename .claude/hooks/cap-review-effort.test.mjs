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

test("denies code-review at max or ultra, whatever the target or case", () => {
  for (const args of [
    "max",
    "MAX",
    "  max main...HEAD",
    "ultra",
    "ultra 123",
    "max abc123..HEAD --fix",
  ]) {
    assert.equal(decide({ skill: "code-review", args }), "deny", args);
  }
  assert.equal(
    decide({ skill: "code-review:code-review", args: "max" }),
    "deny",
  );
});

test("allows code-review at the other levels, with no level, or with max only in a flag", () => {
  for (const args of [
    "low",
    "medium",
    "high",
    "xhigh main...HEAD",
    "",
    "abc123..HEAD",
    "high --max-findings all",
  ]) {
    assert.equal(decide({ skill: "code-review", args }), "allow", args);
  }
  assert.equal(decide({ skill: "code-review" }), "allow");
});

test("ignores other skills called with max", () => {
  assert.equal(decide({ skill: "simplify", args: "max" }), "allow");
  assert.equal(decide({ skill: "my-code-review", args: "max" }), "allow");
});

test("denies a call it cannot parse", () => {
  assert.equal(decide("not json"), "deny");
});
