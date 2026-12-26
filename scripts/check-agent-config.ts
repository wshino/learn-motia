import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = process.argv[2] ?? process.cwd()
const findings: string[] = []

const pkgPath = join(root, 'package.json')
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
  type?: string
  scripts?: Record<string, string>
}
const scripts = Object.keys(pkg.scripts ?? {})

if (pkg.type !== 'module') {
  findings.push('package.json: missing "type": "module". Add it; Motia requires ESM.')
}

function walk(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else out.push(full)
  }
  return out
}

function rel(file: string): string {
  return relative(root, file).split('\\').join('/')
}

const claudeDir = join(root, '.claude')
const cursorDir = join(root, '.cursor')
const rootDocs = readdirSync(root)
  .filter((entry) => entry.endsWith('.md'))
  .map((entry) => join(root, entry))
const docFiles = [
  ...rootDocs,
  ...(existsSync(claudeDir) ? walk(claudeDir) : []),
  ...(existsSync(cursorDir) ? walk(cursorDir) : []),
]

function checkBunRunCommands(file: string) {
  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((line, index) => {
    for (const match of line.matchAll(/bun run ([A-Za-z0-9:_*-]+)/g)) {
      const name = match[1]
      const ok = name.endsWith(':*')
        ? scripts.some((s) => s.startsWith(name.slice(0, -1)))
        : scripts.includes(name)
      if (!ok) {
        findings.push(
          `${rel(file)}:${index + 1}: "bun run ${name}" is not a script in package.json. Use an existing script or add it to package.json.`,
        )
      }
    }
  })
}

for (const file of docFiles) checkBunRunCommands(file)

if (existsSync(join(root, 'bun.lock'))) {
  for (const file of docFiles) {
    const lines = readFileSync(file, 'utf8').split('\n')
    lines.forEach((line, index) => {
      if (/\b(npm|npx|yarn|pnpm)\b/.test(line)) {
        findings.push(
          `${rel(file)}:${index + 1}: doc uses npm/npx/yarn/pnpm in a bun repo (bun.lock). Replace it with bun (bun install, bun run, bunx).`,
        )
      }
    })
  }
}

if (findings.length > 0) {
  for (const finding of findings) console.error(finding)
  process.exit(1)
}

console.log('OK: agent config and docs match package.json and bun.lock')
