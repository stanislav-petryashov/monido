import { readCss, rule } from '../helpers/css'

const css = readCss('src/styles/overview.css')

describe('the Overview stylesheet', () => {
  it('puts the paired cards one under another on a narrow page', () => {
    expect(css).toMatch(/@media \(max-width: 1000px\) \{ \.overview-pair \{ grid-template-columns: minmax\(0, 1fr\)/)
  })

  it('lets the text-sized chart frame determine its height without shrinking labels', () => {
    const chart = rule(readCss('src/styles/record-charts.css'), '.gl-chart, .re-chart, .wchart, .cfband, .cf-detail__chart, .ln-ends__chart')
    expect(chart).toMatch(/width:\s*100%/)
    expect(chart).toMatch(/height:\s*auto/)
    expect(chart).not.toMatch(/max-height:/)
  })

  it('keeps the complete goal name readable below or beside its ring', () => {
    expect(rule(css, '.rings__name')).not.toMatch(/line-clamp|overflow:\s*hidden/)
    expect(rule(css, '.rings__name')).toMatch(/overflow-wrap:\s*anywhere/)
    expect(rule(css, '.rings__name')).not.toMatch(/nowrap/)
  })
})
