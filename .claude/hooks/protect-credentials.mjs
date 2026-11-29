// PreToolUse hook, a guard against accidents rather than a security boundary: any shell command that mentions switching to, reading or falling back to the user's stored GitHub credentials is denied.
import { readFileSync } from "node:fs";

const REASON =
  "Your gh runs as your own account through GH_TOKEN, and using the user's credentials is not allowed";

const TOKEN = String.raw`(?:GH|GITHUB)_TOKEN\b`;

// A run of global flags, each optionally followed by one value.
const FLAGS = String.raw`(?:\s+-\S+(?:\s+[^-\s]\S*)?)*`;

const PATTERNS = [
  String.raw`\bgh(?:\.exe)?["']?${FLAGS}\s+auth\s+(?:login|logout|switch|token|refresh|setup-git|git-credential)\b`,
  String.raw`\bgh(?:\.exe)?["']?\s+auth\s+status\b[^;&|\n]*(?:--show-token|\s-[a-z]*t\b)`,
  String.raw`\bgit(?:\.exe)?["']?${FLAGS}\s+credential`,
  String.raw`\bgit-credential`,
  String.raw`\b${TOKEN}\s*=`,
  String.raw`\{env:${TOKEN}\}\s*=`,
  String.raw`\b(?:unset|export\s+-n)\b[^;&|\n]*\b${TOKEN}`,
  String.raw`(?:\s-[a-z]*u\s*|--un[a-z]*[=\s])["']?${TOKEN}`,
  String.raw`(?:^|[\s;&|(/\\])env(?:\.exe)?${FLAGS}\s+(?:-[a-z]*i[a-z]*|--ig[a-z-]*|-)(?=\s|$)`,
  String.raw`\b(?:Remove-Item|ri|rm|del|erase|Clear-Item|cli|Set-Item|si|Clear-Variable)\b[^;&|\n]*env:[\\/]?${TOKEN}`,
  String.raw`SetEnvironmentVariable\s*\(\s*["']${TOKEN}`,
  String.raw`-UseNewEnvironment\b`,
].map((source) => new RegExp(source, "i"));

let reason;
try {
  const command = String(
    JSON.parse(readFileSync(0, "utf8")).tool_input?.command ?? "",
  );
  if (PATTERNS.some((pattern) => pattern.test(command))) reason = REASON;
} catch (error) {
  reason = `The credentials hook could not read this command (${error.message}), so it is denied`;
}
if (reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `${reason}: hand the step to the user, or put text that only mentions these commands in a file.`,
      },
    }),
  );
}
