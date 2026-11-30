// Run by the verify skill once every step passed, so the commit gate stamps this session's commits "Verified: verify".
import { appendEvent } from './verification-log.mjs';

appendEvent(process.cwd(), process.env.CLAUDE_CODE_SESSION_ID, 'verify');
