// UserPromptSubmit and PostToolUse(Skill) hook: logs each /verify or /code-review the session runs for the commit gate, and never blocks.
import { readFileSync } from 'node:fs';
import { appendEvent, CHECKS } from './verification-log.mjs';

function checkOf(input) {
  if (input.hook_event_name === 'UserPromptSubmit') {
    const command = String(input.prompt ?? '').match(/^\s*\/(\S+)/)?.[1];
    return CHECKS.find((check) => command === check);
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
