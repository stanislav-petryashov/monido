import { expect, it } from 'vitest'
import { readRepo, trackedFiles } from '../helpers/repoFiles'

const MARKDOWN = trackedFiles().filter(file => file.endsWith('.md'))

/** The prose of a Markdown file: fenced code with a language and inline code spans removed (a formula such as `r·B` is code). */
const prose = (text: string) => text.replace(/^```(?!text\b)\w+[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '')

it('the docs join no parts with a middle dot: a comma, a colon, brackets or "|" in a link bar instead', () => {
  // "···" names the row menu's button, it is not a separator
  const hits = MARKDOWN.flatMap(file => prose(readRepo(file)).split('\n')
    .flatMap(line => (/(^|[^·])·([^·]|$)/.test(line) ? [`${file}: ${line.trim().slice(0, 100)}`] : [])))
  expect(hits.slice(0, 30), `${hits.length} line(s) with a middle dot`).toEqual([])
})
