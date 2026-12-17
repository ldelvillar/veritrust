---
description: Review open Dependabot PRs, merge the safe ones (rebasing when needed) and report only those that need attention
allowed-tools: Bash(gh pr:*), Bash(gh api:*), Bash(gh run:*), Bash(git log:*), Bash(git diff:*), Read, Grep, Glob
---

Sweep the open Dependabot PRs on `ldelvillar/veritrust`. The user has authorised merging the safe ones without asking; everything else is reported, never merged.

## Steps

1. List them: `gh pr list --author "app/dependabot" --state open --json number,title,headRefName,mergeable,statusCheckRollup,files`.
2. Classify each PR against the rules below. For a grouped PR, classify every package in it; one package that needs attention makes the whole PR "needs attention".
3. For each safe PR:
   - When it is behind `main` or has conflicts, comment `@dependabot rebase`, wait for the new run and recheck the checks.
   - Merge with `gh pr merge <n> --squash` once every required check is green. Merge them one at a time, rechecking the next PR after each merge since lockfiles conflict.
4. Never use `--admin` or the merge API to get past required checks, and never approve a PR.

## Safe (merge silently)

- Every required check is green.
- Every bump is a patch, or a minor of a package at 1.0 or later.
- The PR touches no file listed in `.github/CODEOWNERS`.

## Needs attention (do not merge)

- A major bump.
- A minor bump of a 0.x package, since it can be breaking.
- Any bump of a critical-path runtime dependency: Next, FastAPI, LangGraph, the LLM provider SDKs, Clerk, Stripe, `psycopg`. Skim the release notes for breaking changes, and say in the report what could change pipeline output, auth or billing.
- A Docker base image, Python or Node version, or GitHub Actions bump.
- A security advisory on the PR, whether or not it merges.
- A PR that touches a CODEOWNERS file, fails CI after a rebase, or cannot be rebased cleanly.

## Report

- When nothing needs attention, reply with one line: how many PRs merged.
- Otherwise list only the PRs that need attention, one line each: number, package, version change, and the reason. Add the merged count at the end.
- Name a failing check with its failure, not just "CI failed". A failure traced to an outside service is reported as such.
