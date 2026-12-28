import { localToday } from '../../src/lib/localToday'

it('is the local calendar day as a UTC midnight, late in the evening and just after midnight', () => {
  for (const [hour, day] of [[23, 7], [0, 8]] as const) {
    expect(localToday(new Date(2031, 0, day, hour, 30)).toISOString()).toBe(`2031-01-0${day}T00:00:00.000Z`)
  }
})
