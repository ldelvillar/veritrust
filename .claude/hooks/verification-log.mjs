// The commit gate's state: each session's verification events, kept in the git common dir so every worktree shares it and nothing gets committed.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// The checks that count as verifying a commit, in the order the stamp names them.
export const CHECKS = ['verify', 'code-review'];

// A Skill tool call's skill name with any leading slash and case removed, so the recorder and the effort cap match the same Skill calls.
export const skillName = (skill) => String(skill ?? '').replace(/^\//, '').toLowerCase();

const SESSION_ID = /^[A-Za-z0-9-]+$/;
const logDirs = new Map();

function logDir(cwd) {
  if (!logDirs.has(cwd)) {
    const commonDir = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    logDirs.set(cwd, join(commonDir, 'claude-commit-gate'));
  }
  return logDirs.get(cwd);
}

function sessionFile(cwd, sessionId) {
  if (!SESSION_ID.test(sessionId ?? '')) throw new Error(`invalid session id ${JSON.stringify(sessionId)}`);
  return join(logDir(cwd), 'sessions', `${sessionId}.jsonl`);
}

// One append per record, so hooks writing at the same time never lose each other's lines.
function append(file, record) {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify({ t: new Date().toISOString(), ...record })}\n`);
}

export function appendEvent(cwd, sessionId, event) {
  append(sessionFile(cwd, sessionId), { event });
}

export function readEvents(cwd, sessionId) {
  const file = sessionFile(cwd, sessionId);
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((line) => {
      try {
        return [JSON.parse(line).event];
      } catch {
        return [];
      }
    });
}

export function appendObserve(cwd, record) {
  append(join(logDir(cwd), 'observe.jsonl'), record);
}
