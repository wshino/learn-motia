import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = process.argv[2] ?? process.cwd()
const workflowsDir = join(root, '.github', 'workflows')
const findings: string[] = []

function rel(file: string): string {
  return relative(root, file).split('\\').join('/')
}

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  scripts?: Record<string, string>
}
const scripts = pkg.scripts ?? {}
const checkScript = scripts.check ?? ''

const required = Object.keys(scripts).filter(
  (name) => name === 'type-check' || name.startsWith('check:') || name.startsWith('lint:'),
)
const invokedByCheck = new Set(
  [...checkScript.matchAll(/bun run ([A-Za-z0-9:_*-]+)/g)].map((match) => match[1]),
)
for (const name of required) {
  if (!invokedByCheck.has(name)) {
    findings.push(
      `package.json: scripts.check does not run "${name}". Add "bun run ${name}" to scripts.check so CI runs it.`,
    )
  }
}

const files = existsSync(workflowsDir)
  ? readdirSync(workflowsDir)
      .filter((entry) => /\.ya?ml$/.test(entry))
      .map((entry) => join(workflowsDir, entry))
  : []

if (files.length === 0) {
  findings.push('.github/workflows: no workflow files. Add .github/workflows/check.yml that runs "bun run check".')
}

let runsCheck = false
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  const lines = text.split('\n')

  if (!/^permissions:\s*$\n(?:[ \t]+[^\n]*\n)*?[ \t]+contents:\s*read\s*$/m.test(text)) {
    findings.push(
      `${rel(file)}: missing top-level "permissions: contents: read". Add it so the workflow token is read-only.`,
    )
  }

  const firstBunRun = lines.findIndex((line) => /^\s*-\s+run:\s*bun run\b/.test(line))
  if (firstBunRun !== -1) {
    const installIndex = lines.findIndex((line) =>
      /^\s*-\s+run:\s*bun install --ignore-scripts\s*$/.test(line),
    )
    if (installIndex === -1 || installIndex > firstBunRun) {
      findings.push(
        `${rel(file)}: runs "bun run" without an earlier "bun install --ignore-scripts" step. Add it before the first bun run step.`,
      )
    }
    if (lines.some((line) => /^\s*-\s+run:\s*bun run check\s*$/.test(line))) runsCheck = true
  }
}

if (files.length > 0 && !runsCheck) {
  findings.push(
    '.github/workflows: no workflow runs "bun run check". Add a "bun run check" step so every check script runs in CI.',
  )
}

if (findings.length > 0) {
  for (const finding of findings) console.error(finding)
  process.exit(1)
}

console.log('OK: workflows are read-only, install dependencies, and run every check script')
