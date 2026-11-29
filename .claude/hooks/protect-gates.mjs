// PreToolUse hook: approving PRs, merging past required checks and using the user's GitHub credentials are the user's alone, so shell commands that would do any of them are denied.
import { readFileSync } from 'node:fs';

const gh = String.raw`\bgh(\.exe)?["']?\s+`;

const RULES = [
  [
    "Merging past required checks is the user's alone",
    [
      new RegExp(String.raw`${gh}pr\s+merge\b.*--admin\b`),
      /\/pulls\/[^/\s]+\/merge\b/,
      /\bmergePullRequest\b/,
      new RegExp(String.raw`${gh}alias\b`),
    ],
  ],
  [
    "Approving a PR is the user's alone",
    [
      new RegExp(String.raw`${gh}pr\s+review\b.*(--approve\b|\s-[a-zA-Z]*a)`),
      /\/reviews\b.*\bAPPROVE\b/,
      /\b(addPullRequestReview|submitPullRequestReview)\b/,
      new RegExp(String.raw`${gh}api\s+graphql\b.*@`),
    ],
  ],
  [
    "Your gh runs as your own account through GH_TOKEN, and using the user's credentials is not allowed",
    [
      new RegExp(String.raw`${gh}auth\s+(login|logout|switch|token|refresh|setup-git)\b`),
      new RegExp(String.raw`${gh}auth\s+status\b.*(--show-token|\s-[a-zA-Z]*t)`),
      /\b(GH|GITHUB)_TOKEN\s*=/,
      /(-u\s+|--unset[=\s]|unset\s+.*|export\s+-n\s+.*)\b(GH|GITHUB)_TOKEN\b/,
      /\bRemove-Item\b.*\benv:/i,
      /SetEnvironmentVariable\b.*\b(GH|GITHUB)_TOKEN\b/i,
      /\bgit\s+credential\b/,
    ],
  ],
];

function decide(raw) {
  const command = JSON.parse(raw).tool_input?.command ?? '';
  return RULES.find(([, patterns]) => patterns.some((pattern) => pattern.test(command)))?.[0];
}

let reason;
try {
  reason = decide(readFileSync(0, 'utf8'));
} catch (error) {
  reason = `The gate hook could not read this command (${error.message}), so it is denied`;
}
if (reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `${reason}: hand the PR to the user.`,
      },
    }),
  );
}
