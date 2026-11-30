// UserPromptSubmit and PostToolUse(Skill) hook: logs each /verify or /code-review the session runs for the commit gate, and never blocks.
import { readFileSync } from 'node:fs';
import { appendEvent } from './verification-log.mjs';

const CHECKS = ['verify', 'code-review'];

function checkOf(input) {
  if (input.hook_event_name === 'UserPromptSubmit') {
    return String(input.prompt ?? '').match(/^\s*\/(verify|code-review)(?=\s|$)/)?.[1];
  }
  const skill = String(input.tool_input?.skill ?? '');
  return CHECKS.find((check) => skill === check || skill.endsWith(`:${check}`));
}

try {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const check = checkOf(input);
  if (check) appendEvent(input.cwd ?? process.cwd(), input.session_id, check);
} catch (error) {
  console.error(`The verification recorder could not log this check: ${error.message}`);
}
