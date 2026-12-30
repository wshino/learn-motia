import { afterAll, describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const repoRoot = join(import.meta.dir, '..')
const temps: string[] = []

function fixture(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'learn-motia-check-'))
  temps.push(root)
  for (const [rel, text] of Object.entries(files)) {
    const file = join(root, rel)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  return root
}

function runCheck(script: string, root: string) {
  const proc = spawnSync(process.execPath, [join(repoRoot, 'scripts', script), root], {
    encoding: 'utf8',
  })
  return { status: proc.status, output: `${proc.stdout}${proc.stderr}` }
}

afterAll(() => {
  for (const root of temps) rmSync(root, { recursive: true, force: true })
})

describe('check-workflows', () => {
  test('fails a workflow that lacks permissions and never runs bun run check', () => {
    const root = fixture({
      'package.json': JSON.stringify({
        scripts: { check: 'bun run check:foo', 'check:foo': 'bun scripts/check-foo.ts' },
      }),
      '.github/workflows/check.yml': [
        'name: check',
        'on:',
        '  pull_request:',
        'jobs:',
        '  check:',
        '    runs-on: ubuntu-latest',
        '    steps:',
        '      - uses: actions/checkout@v4',
        '      - run: bun install --ignore-scripts',
        '      - run: bun run check:foo',
      ].join('\n'),
    })
    const result = runCheck('check-workflows.ts', root)
    expect(result.status).toBe(1)
    expect(result.output).toContain('missing top-level "permissions: contents: read"')
    expect(result.output).toContain('no workflow runs "bun run check"')
  })

  test('fails a workflow that runs bun run before bun install --ignore-scripts', () => {
    const root = fixture({
      'package.json': JSON.stringify({
        scripts: { check: 'bun run check:foo', 'check:foo': 'bun scripts/check-foo.ts' },
      }),
      '.github/workflows/check.yml': [
        'name: check',
        'on:',
        '  pull_request:',
        'permissions:',
        '  contents: read',
        'jobs:',
        '  check:',
        '    runs-on: ubuntu-latest',
        '    steps:',
        '      - uses: actions/checkout@v4',
        '      - run: bun run check',
        '      - run: bun install --ignore-scripts',
      ].join('\n'),
    })
    const result = runCheck('check-workflows.ts', root)
    expect(result.status).toBe(1)
    expect(result.output).toContain('without an earlier "bun install --ignore-scripts" step')
  })

  test('passes the repository', () => {
    const result = runCheck('check-workflows.ts', repoRoot)
    expect(result.status).toBe(0)
  })
})

describe('check-script-kit', () => {
  test('fails a check script that scans TypeScript with a string path', () => {
    const root = fixture({
      'scripts/check-todo-schema-single-source.ts': "const dir = 'src'\nconsole.log(dir)\n",
    })
    const result = runCheck('check-script-kit.ts', root)
    expect(result.status).toBe(1)
    expect(result.output).toContain('reads TypeScript sources without parseTsSource')
  })

  test('fails a check script that imports typescript directly', () => {
    const root = fixture({
      'scripts/check-todo-schema-single-source.ts':
        "import ts from 'typescript'\nconsole.log(ts)\n",
    })
    const result = runCheck('check-script-kit.ts', root)
    expect(result.status).toBe(1)
    expect(result.output).toContain('imports typescript directly')
  })

  test('passes the repository', () => {
    const result = runCheck('check-script-kit.ts', repoRoot)
    expect(result.status).toBe(0)
  })
})

describe('check-agent-config', () => {
  test('fails a root doc that uses npm in a bun repo', () => {
    const root = fixture({
      'package.json': JSON.stringify({ type: 'module', scripts: { dev: 'motia dev' } }),
      'bun.lock': '',
      'README.md': 'npm run dev\n',
    })
    const result = runCheck('check-agent-config.ts', root)
    expect(result.status).toBe(1)
    expect(result.output).toContain('doc uses npm/npx/yarn/pnpm in a bun repo')
  })

  test('fails a root doc that names a missing package script', () => {
    const root = fixture({
      'package.json': JSON.stringify({ type: 'module', scripts: { dev: 'motia dev' } }),
      'bun.lock': '',
      'AGENTS.md': 'bun run missing\n',
    })
    const result = runCheck('check-agent-config.ts', root)
    expect(result.status).toBe(1)
    expect(result.output).toContain('"bun run missing" is not a script in package.json')
  })

  test('passes the repository', () => {
    const result = runCheck('check-agent-config.ts', repoRoot)
    expect(result.status).toBe(0)
  })
})

describe('check-todo-schema-single-source', () => {
  test('fails a second Todo schema outside src/lib/todo-dto.ts', () => {
    const root = fixture({
      'src/steps/create-todo.step.ts': [
        "import { z } from 'zod'",
        'const todoSchema = z.object({',
        '  id: z.string(),',
        '  title: z.string(),',
        '  description: z.string().nullable(),',
        '  completed: z.boolean(),',
        '  createdAt: z.string(),',
        '  updatedAt: z.string(),',
        '})',
        'console.log(todoSchema)',
      ].join('\n'),
    })
    const result = runCheck('check-todo-schema-single-source.ts', root)
    expect(result.status).toBe(1)
    expect(result.output).toContain('declares its own Todo schema')
  })

  test('passes the repository', () => {
    const result = runCheck('check-todo-schema-single-source.ts', repoRoot)
    expect(result.status).toBe(0)
  })
})

describe('lint-no-restating-comments', () => {
  test('fails a comment that restates the code', () => {
    const root = fixture({
      'src/steps/list-todos.step.ts': '// Get all todos\nconst todos = []\nconsole.log(todos)\n',
    })
    const result = runCheck('lint-no-restating-comments.ts', root)
    expect(result.status).toBe(1)
    expect(result.output).toContain('comment restates the code or carries no reason')
  })

  test('passes the repository', () => {
    const result = runCheck('lint-no-restating-comments.ts', repoRoot)
    expect(result.status).toBe(0)
  })
})
