import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseTsSource, relPath, reportFindings, someNode, ts, walkTsFiles } from './lib/check-kit'

const root = process.argv[2] ?? process.cwd()
const scriptsRoot = join(root, 'scripts')
const findings: string[] = []

const OWN_HELPER_REPLACEMENTS: Record<string, string> = {
  rel: 'relPath',
  relPath: 'relPath',
  walk: 'walkFiles',
  walkFiles: 'walkFiles',
  walkTsFiles: 'walkTsFiles',
  reportFindings: 'reportFindings',
}

function importFromKit(sf: ts.SourceFile): { importsTs: boolean; importsParser: boolean } {
  const importsTs = someNode(
    sf,
    (node) =>
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      node.moduleSpecifier.text === 'typescript',
  )
  const importsParser = someNode(sf, (node) => {
    if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) return false
    if (node.moduleSpecifier.text !== './lib/check-kit' || !node.importClause?.namedBindings) {
      return false
    }
    if (!ts.isNamedImports(node.importClause.namedBindings)) return false
    return node.importClause.namedBindings.elements.some(
      (element) => element.name.text === 'parseTsSource' || element.name.text === 'readTsSource',
    )
  })
  return { importsTs, importsParser }
}

function hasCreateSourceFileCall(sf: ts.SourceFile): boolean {
  return someNode(
    sf,
    (node) =>
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'createSourceFile',
  )
}

function hasStringLiteral(sf: ts.SourceFile, value: string): boolean {
  return someNode(sf, (node) => ts.isStringLiteral(node) && node.text === value)
}

function localHelperNames(sf: ts.SourceFile): string[] {
  const names: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name) {
      const name = node.name.text
      if (name in OWN_HELPER_REPLACEMENTS) names.push(name)
    }
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer !== undefined &&
      (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))
    ) {
      const name = node.name.text
      if (name in OWN_HELPER_REPLACEMENTS) names.push(name)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return names
}

function importsRelativePath(sf: ts.SourceFile): boolean {
  return someNode(sf, (node) => {
    if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) return false
    if (node.moduleSpecifier.text !== 'node:path') return false
    const bindings = node.importClause?.namedBindings
    return (
      bindings !== undefined &&
      ts.isNamedImports(bindings) &&
      bindings.elements.some((el) => el.name.text === 'relative')
    )
  })
}

function callsProcessExit(sf: ts.SourceFile): boolean {
  return someNode(
    sf,
    (node) =>
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'process' &&
      node.expression.name.text === 'exit',
  )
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
  for (const name of localHelperNames(sf)) {
    findings.push(
      `${rel}: defines its own ${name} helper. Import ${OWN_HELPER_REPLACEMENTS[name]} from ./lib/check-kit instead.`,
    )
  }
  if (importsRelativePath(sf)) {
    findings.push(
      `${rel}: computes relative paths with node:path relative. Import relPath from ./lib/check-kit instead.`,
    )
  }
  if (callsProcessExit(sf)) {
    findings.push(
      `${rel}: calls process.exit directly. Pass findings to reportFindings from ./lib/check-kit instead.`,
    )
  }
}

findings.sort()
reportFindings(
  findings,
  'OK: check scripts share one TypeScript parser kit (scripts/lib/check-kit.ts)',
)
