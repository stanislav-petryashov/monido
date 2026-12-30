import { describe, expect, it } from 'vitest'
import { accountStats } from '../../src/domain/accountStats'
import { shiftMonth } from '../../src/domain/dates'

// The demo family's series (docs/superpowers/specs/2026-11-08-accounts-mockup/accounts.js), 2023-10 … 2026-09
const LAST = '2026-09'
const monthAt = (i: number) => shiftMonth('2023-10', i)
const series = (balance: number[], income: number[] = [], expense: number[] = []) => ({
  balances: balance.map((value, i) => ({ month: monthAt(i), value })),
  flows: balance.map((_, i) => ({ month: monthAt(i), income: income[i] ?? 0, expense: expense[i] ?? 0 })),
})

const HARBORLINE = series(
  [9480, 9400, 8130, 9260, 9180, 9110, 9040, 8970, 8890, 8820, 8750, 8670, 8600, 8530, 7260, 8380, 8310, 8240, 9960, 9890, 9820, 9750, 9670, 9600, 9530, 9450, 8180, 9310, 9240, 9160, 9090, 9020, 8940, 8870, 8800, 10520],
  [6600, 6600, 9100, 6600, 6600, 6600, 6600, 6600, 6600, 6600, 6600, 6600, 6850, 6850, 9350, 6850, 6850, 6850, 6850, 6850, 6850, 6850, 6850, 6850, 7100, 7100, 9600, 7100, 7100, 7100, 7100, 7100, 7100, 7100, 7100, 7100],
  [3530, 3490, 4350, 3410, 3370, 4030, 3990, 3950, 3910, 3870, 3830, 3790, 3750, 3710, 4570, 3630, 3590, 3550, 3510, 3470, 3430, 3390, 4050, 4010, 3970, 3930, 4790, 3850, 3810, 3770, 3730, 3690, 3650, 3610, 3570, 3530],
)
const GRANITE = series([38020, 38910, 39810, 45900, 46800, 47700, 48600, 49500, 50400, 51310, 52210, 53120, 54030, 54940, 55850, 56770, 57680, 58600, 59520, 60440, 66560, 67480, 68410, 69330, 70260, 71190, 72120, 73060, 73990, 74930, 75860, 76800, 77750, 78690, 79630, 80580])
const stats = (s: ReturnType<typeof series>, last = LAST) => accountStats(s.balances, s.flows, last)

describe('accountStats', () => {
  it('Harborline: the balance and its change over the month and the year', () => {
    const s = stats(HARBORLINE)
    expect(s.last).toBe(10520)
    expect(s.monthChange).toBe(1720)
    expect(s.yearChange).toBe(920)
    expect(s.yearPct).toBeCloseTo(920 / 9600 * 100)
    expect(s.hasFlows).toBe(true)
  })

  it('Granite: no flows', () => {
    expect(stats(GRANITE).hasFlows).toBe(false)
  })

  it('an account with two months has no year change', () => {
    const s = accountStats([{ month: '2026-08', value: 100 }, { month: '2026-09', value: 150 }], [], LAST)
    expect(s).toEqual({ last: 150, monthChange: 50, yearChange: null, yearPct: null, hasFlows: false })
  })

  it('a change over a gap is unknown', () => {
    expect(accountStats([{ month: '2026-05', value: 100 }, { month: '2026-07', value: 130 }], [], '2026-07').monthChange).toBeNull()
  })

  it('ignores months after the last closed one; an account without a row there has no current balance', () => {
    expect(stats(HARBORLINE, '2026-06')).toMatchObject({ last: 8940, monthChange: -80 })
    expect(accountStats([{ month: '2026-01', value: 10 }], [], LAST)).toMatchObject({ last: null, monthChange: null })
  })
})
