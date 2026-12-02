// End-to-end tests of the commit gate: real git repos, the real commit-msg shim, and events logged through the real recorder hook.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOKS_PATH = fileURLToPath(new URL('../../.githooks', import.meta.url));
const RECORDER = fileURLToPath(new URL('./record-verification.mjs', import.meta.url));
const VERIFY_PASSED = fileURLToPath(new URL('./verify-passed.mjs', import.meta.url));
const SESSION = '11111111-2222-3333-4444-555555555555';

// The tests decide which session, if any, a commit comes from, so the runner's own values are dropped.
const baseEnv = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => key !== 'CLAUDE_CODE_SESSION_ID' && !key.startsWith('GIT_')),
);

function run(cwd, args, { session = SESSION, env = {} } = {}) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...baseEnv, GIT_EDITOR: 'true', ...(session ? { CLAUDE_CODE_SESSION_ID: session } : {}), ...env },
  });
  return { status: result.status, stderr: result.stderr };
}

function git(cwd, ...args) {
  const result = run(cwd, args, { session: null });
  assert.equal(result.status, 0, result.stderr);
}

const output = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', env: baseEnv });

function repo(t, mode) {
  const dir = mkdtempSync(join(tmpdir(), 'commit-gate-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.name', 'Test');
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'core.autocrlf', 'false');
  git(dir, 'config', 'core.hooksPath', HOOKS_PATH);
  if (mode) git(dir, 'config', 'commitgate.mode', mode);
  return dir;
}

function write(dir, file, content = `${file}\n`) {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), content);
}

function stage(dir, ...files) {
  for (const file of files) write(dir, file);
  git(dir, 'add', ...files);
}

function record(cwd, input, session = SESSION) {
  const result = spawnSync(process.execPath, [RECORDER], {
    input: typeof input === 'string' ? input : JSON.stringify({ cwd, ...input }),
    encoding: 'utf8',
    env: { ...baseEnv, CLAUDE_CODE_SESSION_ID: session },
  });
  assert.equal(result.status, 0, result.stderr);
  return result;
}

function ranVerify(cwd, session = SESSION) {
  const result = spawnSync(process.execPath, [VERIFY_PASSED], {
    cwd,
    encoding: 'utf8',
    env: { ...baseEnv, CLAUDE_CODE_SESSION_ID: session },
  });
  assert.equal(result.status, 0, result.stderr);
}

const REVIEW_PROMPT = { hook_event_name: 'UserPromptSubmit', prompt: '/code-review high' };
const ranReview = (cwd) => record(cwd, REVIEW_PROMPT);
const message = (dir) => output(dir, 'log', '-1', '--format=%B').trim();
const stamps = (dir) => output(dir, 'log', '-1', '--format=%(trailers:key=Verified,valueonly,separator=%x7c)').trim();
const commitCount = (dir) => Number(output(dir, 'rev-list', '--count', '--all').trim());
const observed = (dir) => {
  const file = join(dir, '.git', 'claude-commit-gate', 'observe.jsonl');
  return existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : [];
};

describe('stamp', () => {
  test('leaves commits from outside a Claude session untouched', (t) => {
    const dir = repo(t, 'enforce');
    stage(dir, 'app.py');
    assert.equal(run(dir, ['commit', '-m', 'feat: x'], { session: null }).status, 0);
    assert.equal(message(dir), 'feat: x');
  });

  test('names the checks the session ran', (t) => {
    const cases = [
      [[], 'none'],
      [[ranVerify], 'verify'],
      [[ranReview], 'code-review'],
      [[ranReview, ranVerify], 'verify, code-review'],
    ];
    for (const [checks, expected] of cases) {
      const dir = repo(t);
      for (const check of checks) check(dir);
      stage(dir, 'app.py');
      assert.equal(run(dir, ['commit', '-m', 'feat: x']).status, 0);
      assert.equal(message(dir), `feat: x\n\nVerified: ${expected}`);
    }
  });

  test('counts a started /code-review but not a started /verify', (t) => {
    const cases = [
      [{ hook_event_name: 'UserPromptSubmit', prompt: '  /code-review' }, 'code-review'],
      [{ hook_event_name: 'UserPromptSubmit', prompt: '/code-reviewx' }, 'none'],
      [{ hook_event_name: 'UserPromptSubmit', prompt: 'please /code-review this' }, 'none'],
      [{ hook_event_name: 'UserPromptSubmit', prompt: '/verify' }, 'none'],
      [{ hook_event_name: 'PostToolUse', tool_input: { skill: 'plugin:code-review' } }, 'code-review'],
      [{ hook_event_name: 'PostToolUse', tool_input: { skill: '/Code-Review' } }, 'code-review'],
      [{ hook_event_name: 'PostToolUse', tool_input: { skill: 'verify' } }, 'none'],
    ];
    for (const [input, expected] of cases) {
      const dir = repo(t);
      record(dir, input);
      stage(dir, 'app.py');
      assert.equal(run(dir, ['commit', '-m', 'feat: x']).status, 0);
      assert.equal(stamps(dir), expected, JSON.stringify(input));
    }
  });

  test('keeps only events from the committing session', (t) => {
    const dir = repo(t);
    ranVerify(dir, 'other-session');
    stage(dir, 'app.py');
    assert.equal(run(dir, ['commit', '-m', 'feat: x']).status, 0);
    assert.equal(stamps(dir), 'none');
  });

  test('replaces a stamp the message carries over from another commit', (t) => {
    const dir = repo(t);
    ranVerify(dir, 'first-session');
    stage(dir, 'app.py');
    const coAuthored = 'feat: x\n\nCo-authored-by: A <a@example.com>';
    assert.equal(run(dir, ['commit', '-m', coAuthored], { session: 'first-session' }).status, 0);
    stage(dir, 'lib.py');
    assert.equal(run(dir, ['commit', '-C', 'HEAD']).status, 0);
    assert.equal(message(dir), `${coAuthored}\nVerified: none`);
  });

  test('leaves a subject that looks like a trailer alone', (t) => {
    const dir = repo(t);
    stage(dir, 'app.py');
    assert.equal(run(dir, ['commit', '-m', 'Verified: nothing']).status, 0);
    assert.equal(message(dir), 'Verified: nothing\n\nVerified: none');
  });

  test('still lets git abort an empty message', (t) => {
    const dir = repo(t, 'enforce');
    stage(dir, 'app.py');
    for (const args of [['-m', ''], ['-m', '  '], ['-v', '-e', '-m', '']]) {
      assert.notEqual(run(dir, ['commit', ...args]).status, 0, args.join(' '));
    }
    assert.equal(output(dir, 'rev-list', '--all').trim(), '');
  });

  test('gates a message of only # lines and leaves it unstamped for git to keep or abort', (t) => {
    const dir = repo(t, 'enforce');
    stage(dir, 'app.py');
    assert.match(run(dir, ['commit', '-m', '#42 fix login']).stderr, /Block 1 of 2/);
    ranVerify(dir);
    assert.notEqual(run(dir, ['-c', 'commit.cleanup=strip', 'commit', '-m', '#42 fix login']).status, 0);
    assert.equal(commitCount(dir), 0);
    assert.equal(run(dir, ['commit', '-m', '#42 fix login']).status, 0);
    assert.equal(message(dir), '#42 fix login');
  });

  test('stamps above the diff that commit -v appends', (t) => {
    const dir = repo(t);
    stage(dir, 'app.py');
    assert.equal(run(dir, ['commit', '-v', '-e', '-m', 'feat: x']).status, 0);
    assert.equal(message(dir), 'feat: x\n\nVerified: none');
  });

  test('keeps the stamp on amends that add nothing gated and gates one that adds code', (t) => {
    const dir = repo(t, 'enforce');
    ranVerify(dir, 'first-session');
    stage(dir, 'app.py');
    assert.equal(run(dir, ['commit', '-m', 'feat: x'], { session: 'first-session' }).status, 0);

    assert.equal(run(dir, ['commit', '--amend', '--no-edit']).status, 0);
    assert.equal(stamps(dir), 'verify');

    stage(dir, 'README.md');
    assert.equal(run(dir, ['commit', '--amend', '--no-edit']).status, 0);
    assert.equal(stamps(dir), 'verify');

    stage(dir, 'docs/guide.txt');
    assert.equal(run(dir, ['commit', '--amend'], { env: { GIT_EDITOR: ':' } }).status, 0);
    assert.equal(stamps(dir), 'verify');

    stage(dir, 'lib.py');
    assert.notEqual(run(dir, ['commit', '--amend', '--no-edit']).status, 0);
  });

  test('stamps nothing in off mode', (t) => {
    const dir = repo(t, 'off');
    stage(dir, 'app.py');
    assert.equal(run(dir, ['commit', '-m', 'feat: x']).status, 0);
    assert.equal(message(dir), 'feat: x');
  });

  test('lets a commit through unstamped when the session id is malformed', (t) => {
    const dir = repo(t, 'enforce');
    stage(dir, 'app.py');
    const result = run(dir, ['commit', '-m', 'feat: x'], { session: '../escape' });
    assert.equal(result.status, 0);
    assert.match(result.stderr, /invalid session id/);
    assert.equal(message(dir), 'feat: x');
  });

  test('shares the session log with linked worktrees', (t) => {
    const dir = repo(t);
    stage(dir, 'app.py');
    git(dir, 'commit', '-q', '-m', 'init');
    const worktree = `${dir}-wt`;
    t.after(() => rmSync(worktree, { recursive: true, force: true }));
    git(dir, 'worktree', 'add', '-q', worktree);
    ranVerify(dir);
    stage(worktree, 'lib.py');
    assert.equal(run(worktree, ['commit', '-m', 'feat: y']).status, 0);
    assert.equal(stamps(worktree), 'verify');
  });
});

describe('observe mode', () => {
  test('logs an unverified commit without blocking it', (t) => {
    const dir = repo(t);
    stage(dir, 'app.py');
    const result = run(dir, ['commit', '-m', 'feat: x']);
    assert.equal(result.status, 0);
    assert.equal(result.stderr, '');
    assert.deepEqual(
      observed(dir).map(({ session, branch, subject, files }) => ({ session, branch, subject, files })),
      [{ session: SESSION, branch: 'main', subject: 'feat: x', files: ['app.py'] }],
    );
  });

  test('treats an unknown mode as observe', (t) => {
    const dir = repo(t, 'bogus');
    stage(dir, 'app.py');
    const result = run(dir, ['commit', '-m', 'feat: x']);
    assert.equal(result.status, 0);
    assert.match(result.stderr, /unknown commitgate\.mode "bogus"/);
    assert.equal(observed(dir).length, 1);
  });
});

describe('enforce mode', () => {
  test('blocks twice, lets the next commit through, then blocks again', (t) => {
    for (const [subject, stamp] of [
      ['feat: x', 'none'],
      ['#42 fix login', ''],
    ]) {
      const dir = repo(t, 'enforce');
      stage(dir, 'app.py');
      for (const block of [1, 2]) {
        const result = run(dir, ['commit', '-m', subject]);
        assert.notEqual(result.status, 0);
        assert.match(result.stderr, new RegExp(`Block ${block} of 2`));
      }
      assert.equal(commitCount(dir), 0);

      const released = run(dir, ['commit', '-m', subject]);
      assert.equal(released.status, 0);
      assert.match(released.stderr, /passes unverified/);
      assert.equal(stamps(dir), stamp, subject);

      stage(dir, 'lib.py');
      assert.match(run(dir, ['commit', '-m', 'feat: y']).stderr, /Block 1 of 2/, subject);
    }
  });

  test('starts a fresh block count after any commit passes', (t) => {
    const dir = repo(t, 'enforce');
    stage(dir, 'app.py');
    assert.match(run(dir, ['commit', '-m', 'feat: x']).stderr, /Block 1 of 2/);
    assert.equal(run(dir, ['commit', '-m', 'feat: x\n\nUnverified-Reason: CI-only change']).status, 0);
    stage(dir, 'lib.py');
    assert.match(run(dir, ['commit', '-m', 'feat: y']).stderr, /Block 1 of 2/);
  });

  test('passes a verified commit', (t) => {
    const dir = repo(t, 'enforce');
    ranVerify(dir);
    stage(dir, 'app.py');
    assert.equal(run(dir, ['commit', '-m', 'feat: x']).status, 0);
    assert.equal(stamps(dir), 'verify');
  });

  test('passes docs-only commits and gates everything else, deletions included', (t) => {
    const dir = repo(t, 'enforce');
    stage(dir, 'app.py');
    git(dir, 'commit', '-q', '-m', 'init');
    stage(dir, 'README.md', 'docs/guide.txt', 'frontend/NOTES.MD');
    assert.equal(run(dir, ['commit', '-m', 'docs: x']).status, 0);
    assert.equal(stamps(dir), 'none');

    git(dir, 'rm', '-q', 'app.py');
    assert.notEqual(run(dir, ['commit', '-m', 'chore: drop app']).status, 0);
  });

  test('passes an unverified commit whose message says why', (t) => {
    const dir = repo(t, 'enforce');
    stage(dir, 'app.py');
    assert.notEqual(run(dir, ['commit', '-m', 'feat: x\n\nUnverified-Reason:']).status, 0);
    assert.equal(run(dir, ['commit', '-m', 'feat: x\n\nUnverified-Reason: CI-only change']).status, 0);
    assert.equal(message(dir), 'feat: x\n\nUnverified-Reason: CI-only change\nVerified: none');
  });

  test('gates the files a commit -a or commit <path> takes, not the index', (t) => {
    const dir = repo(t, 'enforce');
    stage(dir, 'README.md', 'app.py');
    git(dir, 'commit', '-q', '-m', 'init');
    stage(dir, 'lib.py');
    write(dir, 'README.md', 'changed\n');
    assert.equal(run(dir, ['commit', '-m', 'docs: x', 'README.md']).status, 0);

    git(dir, 'rm', '-q', '--cached', 'lib.py');
    write(dir, 'app.py', 'changed\n');
    assert.notEqual(run(dir, ['commit', '-a', '-m', 'feat: x']).status, 0);
  });

  test('passes the commit that concludes a conflicted merge without stamping it', (t) => {
    const dir = repo(t, 'enforce');
    stage(dir, 'app.py');
    git(dir, 'commit', '-q', '-m', 'init');
    git(dir, 'switch', '-q', '-c', 'side');
    write(dir, 'app.py', 'side\n');
    git(dir, 'commit', '-q', '-am', 'side');
    git(dir, 'switch', '-q', 'main');
    write(dir, 'app.py', 'main\n');
    git(dir, 'commit', '-q', '-am', 'main');
    assert.notEqual(run(dir, ['merge', 'side'], { session: null }).status, 0);
    write(dir, 'app.py', 'resolved\n');
    git(dir, 'add', 'app.py');
    assert.equal(run(dir, ['commit', '--no-edit']).status, 0);
    assert.equal(stamps(dir), '');
  });

  test('passes a rebase reword and keeps its original stamp', (t) => {
    const dir = repo(t, 'enforce');
    stage(dir, 'app.py');
    git(dir, 'commit', '-q', '-m', 'init');
    ranVerify(dir, 'first-session');
    stage(dir, 'lib.py');
    assert.equal(run(dir, ['commit', '-m', 'feat: x'], { session: 'first-session' }).status, 0);

    const editor = `${dir}-reword.mjs`;
    t.after(() => rmSync(editor, { force: true }));
    writeFileSync(
      editor,
      "import { readFileSync, writeFileSync } from 'node:fs';\nconst file = process.argv[2];\nwriteFileSync(file, readFileSync(file, 'utf8').replace(/^pick/, 'reword'));\n",
    );
    const sequenceEditor = `"${process.execPath.replaceAll('\\', '/')}" "${editor.replaceAll('\\', '/')}"`;
    const reword = run(dir, ['rebase', '-q', '-i', 'HEAD~1'], { env: { GIT_SEQUENCE_EDITOR: sequenceEditor } });
    assert.equal(reword.status, 0, reword.stderr);
    assert.equal(stamps(dir), 'verify');
  });
});

describe('recorder', () => {
  test('stays silent on input it cannot use', (t) => {
    const dir = repo(t);
    const outside = mkdtempSync(join(tmpdir(), 'not-a-repo-'));
    t.after(() => rmSync(outside, { recursive: true, force: true }));
    for (const input of ['not json', JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: '/code-review', cwd: outside })]) {
      const result = record(dir, input);
      assert.equal(result.stdout, '');
    }
    stage(dir, 'app.py');
    assert.equal(run(dir, ['commit', '-m', 'feat: x']).status, 0);
    assert.equal(stamps(dir), 'none');
  });
});
