import { describe, expect, it } from 'vitest'

import { currentStreak, longestStreak, consistency } from '../streakCalc'
import { toDateStr, today, addDays, getDaysInRange } from '../dateUtils'
import { computeAreaEma, computeComposite, buildScoringTimeSeries } from '../scoring'

// NOTE: currentStreak defines "today" as new Date().toISOString().split('T')[0]
// (UTC calendar date). The helpers below mirror that definition so tests stay
// deterministic regardless of the machine's local time zone.
const utcToday = () => new Date().toISOString().split('T')[0]

// ── streakCalc ──────────────────────────────────────────────────────────────

describe('currentStreak', () => {
  it('returns 0 when there are no checkins', () => {
    expect(currentStreak([])).toBe(0)
  })

  it('returns 1 when only today is checked in', () => {
    expect(currentStreak([utcToday()])).toBe(1)
  })

  it('returns 2 for consecutive yesterday + today', () => {
    const yesterday = toDateStr(addDays(new Date(), -1))
    expect(currentStreak([yesterday, utcToday()])).toBe(2)
  })

  it('returns 1 when the streak is broken', () => {
    const dayBefore = toDateStr(addDays(new Date(), -2))
    expect(currentStreak([dayBefore, utcToday()])).toBe(1)
  })

  it('is not sensitive to input order', () => {
    const yesterday = toDateStr(addDays(new Date(), -1))
    expect(currentStreak([utcToday(), yesterday])).toBe(2)
  })
})

describe('longestStreak', () => {
  it('returns 0 when there are no checkins', () => {
    expect(longestStreak([])).toBe(0)
  })

  it('returns 1 for a single checkin', () => {
    expect(longestStreak(['2026-01-01'])).toBe(1)
  })

  it('counts a consecutive run', () => {
    expect(longestStreak(['2026-01-01', '2026-01-02', '2026-01-03'])).toBe(3)
  })

  it('resets after a gap', () => {
    expect(longestStreak(['2026-01-01', '2026-01-02', '2026-01-04', '2026-01-05'])).toBe(2)
  })
})

describe('consistency', () => {
  it('returns 0 for an empty date list', () => {
    expect(consistency([], 30)).toBe(0)
  })

  it('returns the fraction of window days with a checkin', () => {
    // 10 distinct checkin days inside the last 30 days -> 10/30 = 33%
    const dates = Array.from({ length: 10 }, (_, i) =>
      toDateStr(addDays(new Date(), -i)),
    )
    expect(consistency(dates, 30)).toBe(33)
  })
})

// ── dateUtils ───────────────────────────────────────────────────────────────

describe('toDateStr', () => {
  it('pads month and day with zeros', () => {
    expect(toDateStr(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})

describe('today', () => {
  it('returns the local calendar date as YYYY-MM-DD', () => {
    expect(today()).toBe(toDateStr(new Date()))
  })
})

describe('addDays', () => {
  it('moves forward one day', () => {
    expect(toDateStr(addDays(new Date(2026, 0, 15), 1))).toBe('2026-01-16')
  })

  it('rolls over month and year boundaries', () => {
    expect(toDateStr(addDays(new Date(2026, 11, 31), 1))).toBe('2027-01-01')
  })
})

describe('getDaysInRange', () => {
  it('is inclusive of start and end', () => {
    const days = getDaysInRange(new Date(2026, 0, 1), new Date(2026, 0, 3))
    expect(days).toEqual(['2026-01-01', '2026-01-02', '2026-01-03'])
  })
})

// ── scoring ─────────────────────────────────────────────────────────────────

describe('computeAreaEma', () => {
  it('seeds the first day at completion x 100', () => {
    expect(computeAreaEma([{ date: '2026-01-01', completionRatio: 1 }])).toEqual([
      { date: '2026-01-01', score: 100 },
    ])
  })

  it('applies alpha smoothing from the previous score', () => {
    const series = computeAreaEma(
      [
        { date: '2026-01-01', completionRatio: 1 },
        { date: '2026-01-02', completionRatio: 0 },
      ],
      0.2,
    )
    expect(series[0].score).toBe(100)
    // score = 0.2 * 0 + 0.8 * 100 = 80
    expect(series[1].score).toBe(80)
  })

  it('sorts by date ascending', () => {
    const series = computeAreaEma([
      { date: '2026-01-03', completionRatio: 0.5 },
      { date: '2026-01-01', completionRatio: 1 },
    ])
    expect(series.map((p) => p.date)).toEqual(['2026-01-01', '2026-01-03'])
  })
})

describe('computeComposite', () => {
  it('returns 100 when all four areas are 100 (weights sum to 16)', () => {
    expect(computeComposite({ play: 100, health: 100, mind: 100, social: 100 })).toBe(100)
  })

  it('returns 0 when no areas are provided', () => {
    expect(computeComposite({})).toBe(0)
  })

  it('scales up when only some areas are present', () => {
    // play weight 4: (100 * 4 / 16) * (16 / 4) = 100
    expect(computeComposite({ play: 100 })).toBe(100)
  })

  it('computes the weighted average of present areas', () => {
    // health 100 (w4) + mind 0 (w5): (400 / 16) * (16 / 9) = 44.4
    expect(computeComposite({ health: 100, mind: 0 })).toBe(44.4)
  })
})

describe('buildScoringTimeSeries', () => {
  const habits = [
    { id: 'h1', area: 'health', target_days: '[0,1,2,3,4,5,6]' },
    { id: 'h2', area: 'play', target_days: '[0,1,2,3,4,5,6]' },
  ]

  it('builds a date-aligned series from the entries present', () => {
    const entries = [
      { habitId: 'h1', date: '2026-01-01', area: 'health', completed: true },
      { habitId: 'h2', date: '2026-01-01', area: 'play', completed: false },
    ]
    const series = buildScoringTimeSeries(entries, habits, '2026-01-01')
    expect(series.dates).toEqual(['2026-01-01'])
    // health EMA = 100 (w4), play EMA = 0 (w4) => (400 / 16) * (16 / 8) = 50
    expect(series.composite[0]).toBe(50)
  })

  it('maps DB area aliases to canonical life areas', () => {
    const series = buildScoringTimeSeries(
      [{ habitId: 'h1', date: '2026-01-01', area: 'health', completed: true }],
      [{ id: 'h1', area: 'fitness' }],
      '2026-01-01',
    )
    expect(series.dates).toEqual(['2026-01-01'])
  })
})
