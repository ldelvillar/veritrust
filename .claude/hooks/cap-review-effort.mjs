// PreToolUse hook on Skill: Claude may not start /code-review at the max or ultra level, which cost the most quota.
import { readFileSync } from "node:fs";

const CHECK = "code-review";
const BLOCKED = new Set(["max", "ultra"]);

let reason;
try {
  const input = JSON.parse(readFileSync(0, "utf8")).tool_input ?? {};
  const skill = String(input.skill ?? "");
  const level = String(input.args ?? "")
    .trim()
    .split(/\s+/)[0]
    .toLowerCase();
  if ((skill === CHECK || skill.endsWith(`:${CHECK}`)) && BLOCKED.has(level)) {
    reason = `/code-review ${level} is reserved for the user to start; rerun it at low, medium, high or xhigh as AGENTS.md sets for the change's risk`;
  }
} catch (error) {
  reason = `The review effort hook could not read this skill call (${error.message}), so it is denied`;
}
if (reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
      },
    }),
  );
}
