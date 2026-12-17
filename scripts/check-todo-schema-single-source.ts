import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'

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

const TODO_FIELDS: Record<string, string> = {
  id: 'z.string()',
  title: 'z.string()',
  description: 'z.string().nullable()',
  completed: 'z.boolean()',
  createdAt: 'z.string()',
  updatedAt: 'z.string()',
}

function normalize(text: string): string {
  return text.replace(/\s+/g, '')
}

function isTodoShape(node: ts.Node, sf: ts.SourceFile): boolean {
  if (!ts.isCallExpression(node)) return false
  const callee = node.expression
  if (!ts.isPropertyAccessExpression(callee)) return false
  if (callee.expression.getText(sf) !== 'z' || callee.name.text !== 'object') return false
  const arg = node.arguments[0]
  if (!arg || !ts.isObjectLiteralExpression(arg)) return false
  const fields = new Map<string, string>()
  for (const prop of arg.properties) {
    if (!ts.isPropertyAssignment(prop)) continue
    const name =
      ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : undefined
    if (name) fields.set(name, normalize(prop.initializer.getText(sf)))
  }
  return Object.entries(TODO_FIELDS).every(([key, type]) => fields.get(key) === type)
}

function isIsoMapper(node: ts.Node, sf: ts.SourceFile): boolean {
  if (!ts.isObjectLiteralExpression(node)) return false
  const fields = new Map<string, ts.Expression | undefined>()
  for (const prop of node.properties) {
    if (ts.isShorthandPropertyAssignment(prop)) {
      fields.set(prop.name.text, undefined)
      continue
    }
    if (!ts.isPropertyAssignment(prop)) continue
    const name =
      ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : undefined
    if (name) fields.set(name, prop.initializer)
  }
  const iso = (expr: ts.Expression | undefined) =>
    expr !== undefined &&
    ts.isCallExpression(expr) &&
    ts.isPropertyAccessExpression(expr.expression) &&
    expr.expression.name.text === 'toISOString'
  return fields.has('id') && iso(fields.get('createdAt')) && iso(fields.get('updatedAt'))
}

function lineOf(node: ts.Node, sf: ts.SourceFile): number {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
}

for (const file of walk(srcRoot)) {
  const rel = relative(root, file).split('\\').join('/')
  if (rel === OWNER) continue
  const text = readFileSync(file, 'utf8')
  const sf = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )

  const named = new Set<ts.Node>()
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      if (node.name.text === 'todoSchema' || node.name.text === 'todoResponseSchema') {
        named.add(node)
        findings.push({ file: rel, line: lineOf(node, sf), what: 'declares its own Todo schema' })
      }
    }
    if (ts.isCallExpression(node) && isTodoShape(node, sf)) {
      const isNamed = node.parent !== undefined && named.has(node.parent)
      if (!isNamed) {
        findings.push({
          file: rel,
          line: lineOf(node, sf),
          what: 'declares the Todo field shape inline',
        })
      }
    }
    if (ts.isObjectLiteralExpression(node) && isIsoMapper(node, sf)) {
      findings.push({ file: rel, line: lineOf(node, sf), what: 'maps a Todo record to its DTO by hand' })
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
}

if (findings.length > 0) {
  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
  for (const f of findings) {
    console.error(
      `${f.file}:${f.line}: ${f.what}. Import todoSchema and toTodoDto from ${OWNER} instead.`,
    )
  }
  process.exit(1)
}

console.log(`OK: Todo schema and DTO mapping have one owner (${OWNER})`)
