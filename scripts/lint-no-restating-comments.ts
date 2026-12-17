import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'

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

function extractComments(file: string, src: string): { line: number; text: string }[] {
  const sf = ts.createSourceFile(
    file,
    src,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const seen = new Set<number>()
  const out: { line: number; text: string }[] = []

  const add = (ranges: ts.CommentRange[] | undefined) => {
    for (const range of ranges ?? []) {
      if (seen.has(range.pos)) continue
      seen.add(range.pos)
      const raw = src.slice(range.pos, range.end)
      const text =
        range.kind === ts.SyntaxKind.SingleLineCommentTrivia
          ? raw.slice(2).trim()
          : raw.slice(2, -2).replace(/\n\s*\*?/g, ' ').trim()
      out.push({ line: sf.getLineAndCharacterOfPosition(range.pos).line + 1, text })
    }
  }

  const visit = (node: ts.Node) => {
    add(ts.getLeadingCommentRanges(src, node.pos))
    add(ts.getTrailingCommentRanges(src, node.end))
    for (const child of node.getChildren(sf)) visit(child)
  }
  visit(sf)
  add(ts.getLeadingCommentRanges(src, sf.end))
  return out
}

const ALLOWED = /^(why:|TODO\b|FIXME\b|@ts-)/

for (const file of walk(srcRoot)) {
  const rel = relative(root, file).split('\\').join('/')
  for (const comment of extractComments(file, readFileSync(file, 'utf8'))) {
    if (!ALLOWED.test(comment.text)) {
      findings.push({ file: rel, line: comment.line, text: comment.text })
    }
  }
}

if (findings.length > 0) {
  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
  for (const f of findings) {
    console.error(
      `${f.file}:${f.line}: comment restates the code or carries no reason ("${f.text}"). Delete it; if it records a constraint code cannot express, write \`// why: <reason>\`.`,
    )
  }
  process.exit(1)
}

console.log('OK: no restating comments in src/')
