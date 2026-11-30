// git commit-msg hook for Claude Code sessions: stamps a Verified trailer naming the checks the session ran and gates unverified commits, guarding against accidents rather than a determined bypass.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { appendEvent, appendObserve, CHECKS, readEvents } from './verification-log.mjs';

const MODES = ['off', 'observe', 'enforce'];
const MAX_BLOCKS = 2;
// Commits that combine or replay work already stamped on its own commits.
const REPLAY_STATE = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply', 'sequencer'];
// The line `git commit -v` writes above the diff, which git drops from the message.
const SCISSORS = /^\S -{24} >8 -{24}\r?$/m;

const cwd = process.cwd();
const git = (args, input) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    input,
    maxBuffer: 1 << 28,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
// Git sets GIT_EDITOR to ':' when no editor ran, and then keeps '#' lines as text, so message commands get a comment character no message uses.
const messageGit = (args, input) =>
  git(process.env.GIT_EDITOR === ':' ? ['-c', 'core.commentChar=\x01', ...args] : args, input);

function readMode() {
  let mode = 'observe';
  try {
    mode = git(['config', '--get', 'commitgate.mode']).trim();
  } catch {}
  if (MODES.includes(mode)) return mode;
  console.error(`commit gate: unknown commitgate.mode "${mode}", so it runs in observe mode`);
  return 'observe';
}

function parseTrailers(messageFile) {
  return messageGit(['interpret-trailers', '--parse', messageFile])
    .split('\n')
    .filter((line) => line.includes(':'))
    .map((line) => {
      const separator = line.indexOf(':');
      return { key: line.slice(0, separator).trim().toLowerCase(), value: line.slice(separator + 1).trim() };
    });
}

function blockMessage(files, block) {
  const shown = files.slice(0, 5).join(', ') + (files.length > 5 ? ', ...' : '');
  return [
    `Commit gate: this session has neither passed the verify skill nor run /code-review, and the commit changes files that are not docs (${shown}).`,
    'Run the verify skill until it passes (or run /code-review), then commit again.',
    'If verification does not apply to this change, add a trailer to the commit message saying why, for example "Unverified-Reason: CI-only change with nothing to run".',
    `Block ${block} of ${MAX_BLOCKS}; after ${MAX_BLOCKS} blocks the next commit passes, stamped "Verified: none".`,
  ].join('\n');
}

function main(messageFile) {
  const sessionId = process.env.CLAUDE_CODE_SESSION_ID;
  const mode = readMode();
  if (mode === 'off') return;
  const statePaths = git(['rev-parse', ...REPLAY_STATE.flatMap((name) => ['--git-path', name])]).split('\n');
  if (statePaths.some((path) => path && existsSync(path))) return;

  const message = readFileSync(messageFile, 'utf8');
  const cut = message.search(SCISSORS);
  const text = messageGit(['stripspace', '--strip-comments'], cut === -1 ? message : message.slice(0, cut)).trim();
  // A message with no text must still abort the commit, which a lone stamp would prevent.
  if (!text) return;

  const files = git(['diff', '--cached', '--name-only', '-z', '--no-renames']).split('\0').filter(Boolean);
  const trailers = parseTrailers(messageFile);
  const events = readEvents(cwd, sessionId);
  const ran = CHECKS.filter((check) => events.includes(check));
  const gated = files.some((file) => !/\.md$/i.test(file) && !file.startsWith('docs/'));
  const explained = trailers.some((trailer) => trailer.key === 'unverified-reason' && trailer.value);

  if (gated && ran.length === 0 && !explained) {
    if (mode === 'observe') {
      appendObserve(cwd, {
        session: sessionId,
        branch: git(['branch', '--show-current']).trim(),
        subject: text.split('\n')[0],
        files: files.slice(0, 20),
      });
    } else {
      const blocks = events.slice(events.lastIndexOf('commit') + 1).filter((event) => event === 'block').length;
      if (blocks < MAX_BLOCKS) {
        appendEvent(cwd, sessionId, 'block');
        console.error(blockMessage(files, blocks + 1));
        process.exitCode = 1;
        return;
      }
      console.error(
        `Commit gate: after ${MAX_BLOCKS} blocks this commit passes unverified, stamped "Verified: none"; tell the user.`,
      );
    }
  }

  // Each commit that passes starts a fresh block count.
  appendEvent(cwd, sessionId, 'commit');
  // A commit that changes nothing gated, such as a message-only or docs-only amend, keeps the stamp it already has.
  if (!gated && trailers.some((trailer) => trailer.key === 'verified')) return;
  // Replaces a stamp the message carried over, such as from an amend or `commit -c`.
  messageGit([
    'interpret-trailers',
    '--in-place',
    '--if-exists',
    'replace',
    '--trailer',
    `Verified: ${ran.join(', ') || 'none'}`,
    messageFile,
  ]);
}

try {
  main(process.argv[2]);
} catch (error) {
  console.error(`commit gate error: ${error.message}; the commit is allowed`);
}
