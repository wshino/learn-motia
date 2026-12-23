import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseTsSource, relPath, reportFindings, ts, walkTsFiles } from './lib/check-kit'

const root = process.argv[2] ?? process.cwd()
const scriptsRoot = join(root, 'scripts')
const findings: string[] = []

function importFromKit(sf: ts.SourceFile): { importsTs: boolean; importsParser: boolean } {
  let importsTs = false
  let importsParser = false
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const spec = node.moduleSpecifier.text
      if (spec === 'typescript') importsTs = true
      if (spec === './lib/check-kit' && node.importClause?.namedBindings) {
        if (ts.isNamedImports(node.importClause.namedBindings)) {
          importsParser = node.importClause.namedBindings.elements.some(
            (element) =>
              element.name.text === 'parseTsSource' || element.name.text === 'readTsSource',
          )
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return { importsTs, importsParser }
}

function hasCreateSourceFileCall(sf: ts.SourceFile): boolean {
  let found = false
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'createSourceFile'
    ) {
      found = true
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return found
}

function hasStringLiteral(sf: ts.SourceFile, value: string): boolean {
  let found = false
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) && node.text === value) found = true
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return found
}

for (const file of walkTsFiles(scriptsRoot)) {
  const rel = relPath(root, file)
  if (rel.startsWith('scripts/lib/')) continue
  const sf = parseTsSource(file, readFileSync(file, 'utf8'))
  const { importsTs, importsParser } = importFromKit(sf)

  if (importsTs) {
    findings.push(
      `${rel}: imports typescript directly. Import { ts } from ./lib/check-kit instead so every script shares one parser setup.`,
    )
  }
  if (hasCreateSourceFileCall(sf)) {
    findings.push(
      `${rel}: calls ts.createSourceFile directly. Import parseTsSource from ./lib/check-kit instead.`,
    )
  }
  if (hasStringLiteral(sf, 'src') && !importsParser) {
    findings.push(
      `${rel}: reads TypeScript sources without parseTsSource or readTsSource. Import them and walkTsFiles from ./lib/check-kit instead of hand-parsing with regex or char loops.`,
    )
  }
}

findings.sort()
reportFindings(
  findings,
  'OK: check scripts share one TypeScript parser kit (scripts/lib/check-kit.ts)',
)
