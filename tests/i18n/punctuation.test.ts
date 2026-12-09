import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

type Tree = { [key: string]: string | Tree }

function values(tree: Tree, prefix = ''): [string, string][] {
  return Object.entries(tree).flatMap(([k, v]): [string, string][] =>
    typeof v === 'string' ? [[prefix + k, v]] : values(v, `${prefix}${k}.`))
}

const ROOT = join(__dirname, '..', '..')
const LOCALES = join(ROOT, 'src', 'locales')
const DEMO = join(ROOT, 'src', 'demo')
const json = (dir: string) => readdirSync(dir).filter(f => f.endsWith('.json')).map(f => join(dir, f))
// every language's main file and chunks (src/locales/<chunk>/<lang>.json), the design catalog's and the demo families'
const files = [
  ...json(LOCALES),
  ...readdirSync(LOCALES, { withFileTypes: true }).filter(e => e.isDirectory()).flatMap(e => json(join(LOCALES, e.name))),
  ...json(join(ROOT, 'design', 'locales')),
  ...json(DEMO),
]

describe('UI punctuation', () => {
  it('no UI string or demo name uses an em dash as punctuation', () => {
    // "—" before a colon is the missing-value mark ("Of —:", French "Sur — :"); a dash between words becomes a colon, a comma or brackets
    const bad = files.flatMap(file => values(JSON.parse(readFileSync(file, 'utf8')) as Tree)
      .filter(([, v]) => /(^|\s)—(\s|$)/.test(v.replace(/—\s*:/g, ''))).map(([k]) => `${relative(ROOT, file)}: ${k}`))
    expect(bad).toEqual([])
  })
})
