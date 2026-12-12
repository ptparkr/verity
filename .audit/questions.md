# Verity — calculation intent questions

Ambiguities found while writing the starter tests
(`client/src/lib/__tests__/calculations.test.ts`). The intended behavior is not
obvious from the function names and comments alone, so I am listing them here
rather than guessing. The tests assert the most literal reading of the code;
where the code and a comment disagree, both are noted.

## 1. streakCalc.currentStreak — what is "today" / "yesterday"?

File: `client/src/lib/streakCalc.ts`

- `today` is `new Date().toISOString().split('T')[0]` — the **UTC** calendar date.
- `yesterday` is `Date.now() - 86400000` — exactly 24 hours ago on the **local**
  clock, then converted to an ISO date string (UTC).

Across daylight-saving transitions (23/25-hour days) and near midnight UTC these
two notions can disagree or even coincide (`yesterday === today`). Question:
should streak math use local calendar dates everywhere (like
`habitStorage.computeHabitStreak` does with `toDateStr(new Date())`)?

Related duplication: `habitStorage.computeHabitStreak` (server-side of the
client, used by `useHabits`) is a second streak implementation with different
"today/yesterday" logic than `streakCalc.currentStreak`. Which one is
authoritative?

## 2. streakCalc.consistency — are duplicate dates deduplicated?

File: `client/src/lib/streakCalc.ts`, line 41

`dates.filter(d => d >= cutoff).length` counts every entry, so duplicate dates
inside the window make the percentage exceed 100. Is the intent to deduplicate
dates and/or cap the result at 100?

## 3. scoring.buildScoringTimeSeries — default lookback window

File: `client/src/lib/scoring.ts`, lines 180-188

The doc comment says `startDate` "Defaults to 90 days ago", but the code uses
`offsetDate(new Date(), -365)` (365 days). Which is intended: 90 or 365?

## 4. dateUtils.formatDate / getWeekdayShort — local time and environment locale

File: `client/src/lib/dateUtils.ts`, lines 28-40

Both parse `dateStr + 'T00:00:00'` in **local** time and render with
`toLocaleDateString('en-US', ...)`, which depends on the host environment's
locale and time zone. Is that the intended display behavior, or should these be
UTC/fixed-locale?
