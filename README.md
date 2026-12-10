# jrvs-works/ci

Shared CI for JRVS.works and friends (RANDSUM included): three required checks every repo runs the same way.

| Check | What it proves | Where it runs |
| --- | --- | --- |
| **Test** | `bun install --frozen-lockfile`, then the repo's own check command (default `bun run check`) | `test.yml` |
| **Audit** | `bun audit` finds no high or critical advisory that this change adds. Advisories already on main never block an unrelated PR; a weekly run reports everything as "Audit (full)" | `audit.yml`, `audit/` action |
| **Review** | Every new commit carries a passing Claude review stamp for its exact diff | `review.yml`, `review/` action |

## Adopt it

1. Copy [`examples/required.yml`](examples/required.yml) to `.github/workflows/required.yml`.
2. Add the stamp command: `bun add -d github:jrvs-works/ci#v1`.
3. In the branch ruleset for `main`, require `test / Test`, `audit / Audit` and `review / Review`.

## The review stamp

The review runs on your own machine, never in CI with a token:

```bash
# in Claude Code, after committing
/code-review                  # fix findings until it passes
bun review-stamp stamp pass   # adds an Agent-Reviewed trailer to each new commit
git push
```

The stamp hashes each commit's changed lines, so editing a commit after its review breaks the stamp. Review it again and stamp again. A pure `git revert` needs no stamp. For a commit that reached main without a stamp, review it and then run `bun review-stamp vouch <sha>`.

The stamp proves that a passing review was recorded for that exact change. It can't prove the review was any good, and anyone with push rights can forge one. What it catches is "I forgot" and "it failed".

## Audit exceptions

To accept an advisory, list its ID in `.github/audit-allow.txt` with a `# reason`, and land that through a PR.

## Versions

Callers pin `@v1`. That tag moves forward for compatible changes, and a breaking change gets `v2`.

MIT. The scripts come from Kith's review and audit gates (jrvs-works/kith-town).
