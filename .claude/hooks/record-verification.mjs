// UserPromptSubmit and PostToolUse(Skill) hook: logs each /code-review the session starts for the commit gate, and never blocks.
import { readFileSync } from 'node:fs';
import { appendEvent } from './verification-log.mjs';

// The built-in review counts once started; verify counts only when its skill reports a pass through verify-passed.mjs.
const CHECK = 'code-review';

function startsCheck(input) {
  if (input.hook_event_name === 'UserPromptSubmit') {
    return String(input.prompt ?? '').match(/^\s*\/(\S+)/)?.[1] === CHECK;
  }
  const skill = String(input.tool_input?.skill ?? '');
  return skill === CHECK || skill.endsWith(`:${CHECK}`);
}

try {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  // Keyed on the same env var the commit gate reads, so both always name the same session log.
  if (startsCheck(input)) appendEvent(input.cwd ?? process.cwd(), process.env.CLAUDE_CODE_SESSION_ID, CHECK);
} catch (error) {
  console.error(`The verification recorder could not log this check: ${error.message}`);
}
