// PreToolUse hook: your gh runs as your own account through GH_TOKEN, so shell commands that would switch to, read or fall back to the user's stored GitHub credentials are denied.
import { readFileSync } from "node:fs";

const REASON =
  "Your gh runs as your own account through GH_TOKEN, and using the user's credentials is not allowed";

// Sub-commands start after a separator, a subshell or a `bash -c "`/`cmd /c` string.
const SEPARATOR = /[;&|\n`({]|\$\(|\s-c(?:ommand)?\s+["']|\s\/c\s+/i;

// Leading env assignments and wrappers that still run the command after them.
const PREFIX = String.raw`^(?:(?:\w+=\S*|sudo|command|exec|nohup|time)\s+)*["']?`;

const TOKEN = String.raw`\b(?:GH|GITHUB)_TOKEN\b`;

const PATTERNS = [
  new RegExp(
    String.raw`${PREFIX}gh(?:\.exe)?["']?\s+(?:-\S+\s+\S+\s+)*auth\s+(?:login|logout|switch|token|refresh|setup-git)\b`,
    "i",
  ),
  new RegExp(
    String.raw`${PREFIX}gh(?:\.exe)?["']?\s+auth\s+status\b.*(?:--show-token|\s-[a-z]*t\b)`,
    "i",
  ),
  new RegExp(
    String.raw`${PREFIX}git(?:\.exe)?["']?\s+(?:-\S+\s+\S+\s+)*credential\b`,
    "i",
  ),
  new RegExp(String.raw`${PREFIX}git-credential`, "i"),
  new RegExp(
    String.raw`^(?:\w+=\S*\s+)*(?:export\s+|\$env:)?${TOKEN}\s*=`,
    "i",
  ),
  new RegExp(String.raw`^(?:unset|export\s+-n)\b.*${TOKEN}`),
  /^env\b(?:\s+\S+)*?\s+(?:-[a-zA-Z]*i|--ignore-environment|-)(?:\s|$)/,
  new RegExp(String.raw`^env\b.*(?:-u\s*|--unset[=\s])["']?${TOKEN}`),
  new RegExp(
    String.raw`^(?:Remove-Item|ri|rm|del|erase|Clear-Item|cli|Set-Item|si|Clear-Variable)\b.*\benv:${TOKEN}`,
    "i",
  ),
];

// Matched against the whole command, since splitting on `(` would cut the call apart.
const ANYWHERE = /SetEnvironmentVariable\s*\(\s*["'](?:GH|GITHUB)_TOKEN/i;

function denies(raw) {
  const command = String(JSON.parse(raw).tool_input?.command ?? "");
  if (ANYWHERE.test(command)) return true;
  return command
    .split(SEPARATOR)
    .map((part) => part.trim())
    .some((part) => PATTERNS.some((pattern) => pattern.test(part)));
}

let reason;
try {
  if (denies(readFileSync(0, "utf8"))) reason = REASON;
} catch (error) {
  reason = `The credentials hook could not read this command (${error.message}), so it is denied`;
}
if (reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `${reason}: hand the step to the user.`,
      },
    }),
  );
}
