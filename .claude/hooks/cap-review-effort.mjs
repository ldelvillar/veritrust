// PreToolUse hook on Skill: Claude must start the built-in /code-review at an explicit level below max, since max and ultra cost the most quota.
import { readFileSync } from "node:fs";

const ALLOWED = new Set(["low", "medium", "high", "xhigh"]);
const BLOCKED = new Set(["max", "ultra"]);
const LEVELS =
  "low, medium, high or xhigh, as AGENTS.md sets for the change's risk";

let reason;
try {
  const input = JSON.parse(readFileSync(0, "utf8")).tool_input ?? {};
  const skill = String(input.skill ?? "");
  const level = String(input.args ?? "")
    .trim()
    .split(/\s+/)[0]
    .toLowerCase();
  const builtIn = skill === "code-review";
  if ((builtIn || skill.endsWith(":code-review")) && BLOCKED.has(level)) {
    reason = `/code-review ${level} is reserved for the user to start; rerun it at ${LEVELS}`;
  } else if (builtIn && !ALLOWED.has(level)) {
    reason = `/code-review reads its level only from the first word and otherwise reuses the user's last one, which may be max; rerun it with ${LEVELS} first`;
  }
} catch {
  // Unreadable input passes, so a payload change never blocks verify or other skills.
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
