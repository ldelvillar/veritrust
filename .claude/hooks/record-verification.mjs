// UserPromptSubmit and PostToolUse(Skill) hook: logs each /code-review the session starts for the commit gate, and never blocks.
import { readFileSync } from 'node:fs';
import { appendEvent, skillName } from './verification-log.mjs';

// The built-in review counts once started; verify counts only when its skill reports a pass through verify-passed.mjs.
const CHECK = 'code-review';

function startsCheck(input) {
  if (input.hook_event_name === 'UserPromptSubmit') {
    return String(input.prompt ?? '').match(/^\s*\/(\S+)/)?.[1] === CHECK;
  }
  const skill = skillName(input.tool_input?.skill);
  return skill === CHECK || skill.endsWith(`:${CHECK}`);
}

try {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  // Keyed on the env var the commit gate reads, so both name the same session log, with the payload's id as a fallback.
  const sessionId = process.env.CLAUDE_CODE_SESSION_ID ?? input.session_id;
  if (startsCheck(input)) appendEvent(input.cwd ?? process.cwd(), sessionId, CHECK);
} catch (error) {
  console.error(`The verification recorder could not log this check: ${error.message}`);
}
