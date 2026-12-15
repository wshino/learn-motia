import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const OWNER = 'src/lib/todo-dto.ts'
const root = process.argv[2] ?? process.cwd()
const srcRoot = join(root, 'src')

type Finding = { file: string; line: number; what: string }

const findings: Finding[] = []

function walk(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full)
  }
  return out
}

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split('\n').length
}

for (const file of walk(srcRoot)) {
  const rel = relative(root, file).split('\\').join('/')
  if (rel === OWNER) continue
  const text = readFileSync(file, 'utf8')

  const decl = /\bconst\s+(?:todoResponseSchema|todoSchema)\b/.exec(text)
  if (decl) {
    findings.push({
      file: rel,
      line: lineOf(text, decl.index),
      what: 'declares its own Todo schema',
    })
  }

  const shape = /z\.object\(\{[\s\S]*?completed:\s*z\.boolean\(\)[\s\S]*?createdAt:\s*z\.string\(\)[\s\S]*?updatedAt:\s*z\.string\(\)[\s\S]*?\}\)/m.exec(
    text,
  )
  if (shape && !decl) {
    findings.push({
      file: rel,
      line: lineOf(text, shape.index),
      what: 'declares the Todo field shape inline',
    })
  }

  const mapper = /createdAt:\s*[^\n,]+\.toISOString\(\)[\s\S]{0,200}?updatedAt:\s*[^\n,]+\.toISOString\(\)/m.exec(
    text,
  )
  if (mapper) {
    findings.push({
      file: rel,
      line: lineOf(text, mapper.index),
      what: 'maps a Todo record to its DTO by hand',
    })
  }
}

if (findings.length > 0) {
  for (const f of findings) {
    console.error(
      `${f.file}:${f.line}: ${f.what}. Import todoSchema and toTodoDto from ${OWNER} instead.`,
    )
  }
  process.exit(1)
}

console.log(`OK: Todo schema and DTO mapping have one owner (${OWNER})`)
