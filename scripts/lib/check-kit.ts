import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'

export { ts }

export function walkFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...walkFiles(full))
    else out.push(full)
  }
  return out
}

export function walkTsFiles(dir: string): string[] {
  return walkFiles(dir).filter((file) => /\.(ts|tsx)$/.test(file))
}

export function relPath(root: string, file: string): string {
  return relative(root, file).split('\\').join('/')
}

export function parseTsSource(file: string, text: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
}

export function readTsSource(root: string, file: string): { rel: string; sf: ts.SourceFile } {
  return { rel: relPath(root, file), sf: parseTsSource(file, readFileSync(file, 'utf8')) }
}

export function someNode(sf: ts.SourceFile, predicate: (node: ts.Node) => boolean): boolean {
  let found = false
  const visit = (node: ts.Node) => {
    if (found) return
    if (predicate(node)) {
      found = true
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return found
}

export function lineOf(sf: ts.SourceFile, node: ts.Node): number {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
}

export function reportFindings(findings: string[], okMessage: string): void {
  if (findings.length > 0) {
    for (const finding of findings) console.error(finding)
    process.exit(1)
  }
  console.log(okMessage)
}
