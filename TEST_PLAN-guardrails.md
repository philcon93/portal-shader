# Test plan: guardrails tooling

Junior engineers should implement these tests on a branch from `chore/guardrails`. Do not change the guardrail behaviour unless a test shows it is wrong.

Suggested layout: `scripts/check-commit-authors.test.mjs` and ESLint fixture files under `lint-fixtures/` that the unit tests lint in-process. Keep fixtures out of the default `pnpm lint` run.

## 1. Pre-push hook / author check script

Use a temporary git repo so tests do not rewrite this project's history. The production `commit-authors.json` allows only `13529653+philcon93@users.noreply.github.com`.

| Case | Setup | Expected |
| --- | --- | --- |
| Allowed author | Commit with `user.email=13529653+philcon93@users.noreply.github.com` | Exit 0 |
| Blocked author | Commit with any other email, e.g. `agent@example.com` | Exit 1, stderr names the SHA and email |
| Mixed range | One allowed commit and one blocked commit | Exit 1 |
| Empty range | `--range HEAD..HEAD` | Exit 0, reports 0 commits |
| Pre-push allowed | Feed stdin `refs/heads/topic <allowed-sha> refs/heads/topic <zero-sha>` for a new branch whose unique commits (not already on a remote) are allowed | Exit 0 |
| Pre-push new branch ignores remote history | New branch based on `main`, whose older commits have other author emails, plus one allowed new commit | Exit 0 |
| Pre-push blocked | Same, but the new commit has a disallowed author | Exit 1 |
| Pre-push delete | Local SHA is all zeros (branch delete) | Exit 0, nothing to check |
| Config missing / empty list | `allowedAuthorEmails` missing or `[]` | Exit 1 |

Also invoke `.githooks/pre-push` the way git does and assert the same pass/fail results.

## 2. CI author-check invocation

The workflow runs:

```bash
node scripts/check-commit-authors.mjs --range "origin/${{ github.base_ref }}..${{ github.event.pull_request.head.sha }}"
```

Tests should prove:

- `--range origin/main..<pr-head>` inspects **only** commits after the merge-base with the simulated base, not commits already on `main`.
- A PR branch whose new commits are allowed passes even if `main` contains older commits with other author emails.
- A PR branch that adds a commit with a disallowed author fails.
- A GitHub-style merge commit (`HEAD` = merge of the PR into `main`, authored with a non-allowed email) is ignored when the range ends at the PR head SHA, and `--range` skips merge commits.
- A missing `--range` value exits non-zero.

Do not require GitHub Actions itself; invoke the same CLI the workflow uses.

## 3. Lint bans fire on fixture snippets

Lint each snippet with `eslint.config.mjs` and, for CSS, `stylelint.config.mjs`. Each bad snippet must report the named rule; the matching good snippet must be clean.

### `as never`

Bad: `const value = input as never;`
Good: `const value = input as string;`

### `as unknown as`

Bad: `const value = input as unknown as string;`
Good: `const value = String(input);`

### leftover `console.log`

Bad: `console.log("debug");`
Good: `console.error("failed");` and `console.warn("deprecated");`

### Invalid DOM nesting (`<div>` inside `<p>`)

Bad:

```tsx
export function Bad() {
  return (
    <p>
      Hello
      <div>block</div>
    </p>
  );
}
```

Good:

```tsx
export function Good() {
  return (
    <div>
      <p>Hello</p>
      <div>block</div>
    </div>
  );
}
```

Expect `validate-jsx-nesting/no-invalid-jsx-nesting` on the bad snippet.

### Stylelint `no-duplicate-selectors`

Bad:

```css
body { color: red; }
body { color: blue; }
```

Good:

```css
body { color: red; }
```
