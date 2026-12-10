import { describe, expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const STAMP = join(import.meta.dir, '..', 'bin', 'review-stamp.mjs')

function repo(): { dir: string; git: (...args: string[]) => string; stamp: (...args: string[]) => { code: number; out: string } } {
  const dir = mkdtempSync(join(tmpdir(), 'stamp-'))
  const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: dir, env, encoding: 'utf8' }).trim()
  const stamp = (...args: string[]): { code: number; out: string } => {
    try {
      return { code: 0, out: execFileSync('node', [STAMP, ...args], { cwd: dir, env, encoding: 'utf8', stdio: 'pipe' }) }
    } catch (error) {
      const e = error as { status: number; stdout: string; stderr: string }
      return { code: e.status, out: e.stdout + e.stderr }
    }
  }
  git('init', '-q', '-b', 'main')
  writeFileSync(join(dir, 'a.txt'), 'one\n')
  git('add', '.')
  git('commit', '-q', '-m', 'base\n\nRefs: none')
  return { dir, git, stamp }
}

describe('review-stamp', () => {
  test('a stamped pass passes; an unstamped commit fails', () => {
    const { dir, git, stamp } = repo()
    const base = git('rev-parse', 'HEAD')
    git('checkout', '-q', '-b', 'feature')
    writeFileSync(join(dir, 'a.txt'), 'two\n')
    git('commit', '-q', '-am', 'change\n\nRefs: #1')
    expect(stamp('check', base, 'HEAD').code).toBe(1)
    expect(stamp('stamp', 'pass', '--base', 'main').code).toBe(0)
    expect(stamp('check', base, 'HEAD').code).toBe(0)
  })

  test('a fail stamp, or a change after the review, fails', () => {
    const { dir, git, stamp } = repo()
    const base = git('rev-parse', 'HEAD')
    git('checkout', '-q', '-b', 'feature')
    writeFileSync(join(dir, 'a.txt'), 'two\n')
    git('commit', '-q', '-am', 'change\n\nRefs: #1')
    stamp('stamp', 'fail', '--base', 'main')
    expect(stamp('check', base, 'HEAD').out).toContain('its review failed')
    stamp('stamp', 'pass', '--base', 'main')
    writeFileSync(join(dir, 'a.txt'), 'three\n')
    git('commit', '-q', '--amend', '--no-edit', '-a')
    expect(stamp('check', base, 'HEAD').out).toContain('changed after its review')
  })

  test('a pure revert needs no stamp and clears what it undoes', () => {
    const { dir, git, stamp } = repo()
    const base = git('rev-parse', 'HEAD')
    writeFileSync(join(dir, 'a.txt'), 'two\n')
    git('commit', '-q', '-am', 'oops\n\nRefs: none')
    git('revert', '--no-edit', 'HEAD')
    expect(stamp('check', base, 'HEAD').code).toBe(0)
  })
})
