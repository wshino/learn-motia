import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = process.argv[2] ?? process.cwd()
const srcRoot = join(root, 'src')

type Finding = { file: string; line: number; text: string }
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

function extractComments(src: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = []
  let i = 0
  let line = 1
  while (i < src.length) {
    const c = src[i]
    const n = src[i + 1]
    if (c === '\n') {
      line++
      i++
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      const q = c
      i++
      while (i < src.length && src[i] !== q) {
        if (src[i] === '\\') i++
        if (src[i] === '\n') line++
        i++
      }
      i++
      continue
    }
    if (c === '/' && n === '/') {
      i += 2
      const start = i
      while (i < src.length && src[i] !== '\n') i++
      out.push({ line, text: src.slice(start, i).trim() })
      continue
    }
    if (c === '/' && n === '*') {
      const startLine = line
      i += 2
      const start = i
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') line++
        i++
      }
      const text = src.slice(start, i).replace(/\n\s*\*?/g, ' ').trim()
      out.push({ line: startLine, text })
      i += 2
      continue
    }
    i++
  }
  return out
}

const ALLOWED = /^(why:|TODO\b|FIXME\b|@ts-)/

for (const file of walk(srcRoot)) {
  const rel = relative(root, file).split('\\').join('/')
  for (const comment of extractComments(readFileSync(file, 'utf8'))) {
    if (!ALLOWED.test(comment.text)) {
      findings.push({ file: rel, line: comment.line, text: comment.text })
    }
  }
}

if (findings.length > 0) {
  for (const f of findings) {
    console.error(
      `${f.file}:${f.line}: comment restates the code or carries no reason ("${f.text}"). Delete it; if it records a constraint code cannot express, write \`// why: <reason>\`.`,
    )
  }
  process.exit(1)
}

console.log('OK: no restating comments in src/')
