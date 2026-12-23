import { describe, expect, it } from 'vitest'
import { addDays } from './date'
import {
  categoryChanges,
  categoryShares,
  frequentPlaces,
  hasSpending,
  patternSpending,
  patternTransactions,
  percentages,
  subjectParticle,
  topWeek,
  weekdayAverages,
  weeklyTotals,
} from './pattern'
import { monthSpending } from './summary'
import type { Transaction } from './transaction'

let seq = 0
const tx = (date: string, amount: number, extra: Partial<Transaction> = {}): Transaction => ({
  id: `t${++seq}`,
  date,
  amount,
  payment: '현금',
  merchant: '지어낸 가게',
  item: '',
  category: 'etc',
  memo: '',
  kind: 'expense',
  source: 'manual',
  needsCheck: false,
  ...extra,
})
const TODAY = '2026-12-22'
const month = [
  tx('2026-12-01', 10_000, { category: 'a' }),
  tx('2026-12-05', 20_000, { category: 'b' }),
  tx('2026-12-06', 300_000, { category: 'c', source: 'fixed' }),
  tx('2026-12-12', 40_000, { category: 'd', source: 'installment' }),
  tx('2026-12-20', 50_000, { category: 'e' }),
  tx('2026-12-21', 6_000, { category: 'f' }),
  tx('2026-12-22', 7_000, { category: 'g' }),
  tx('2026-12-22', -90_000, { category: 'h' }),
  tx('2026-12-25', 999_000, { category: 'a' }),
  tx('2026-12-10', 500_000, { kind: 'saving', category: '' }),
  tx('2026-11-30', 1_000),
]
const sum = (list: readonly { amount: number }[]) => list.reduce((s, x) => s + x.amount, 0)

describe('전환', () => {
  it('주별 합계와 분류별 합계가 각각 그 달 지출과 같다', () => {
    for (const exclude of [false, true]) {
      const list = patternTransactions(month, exclude)
      const spending = patternSpending(month, '2026-12', TODAY, exclude)
      const { top, rest, others } = categoryShares(list, '2026-12', TODAY)
      expect(sum(weeklyTotals(list, '2026-12', TODAY))).toBe(spending)
      expect(sum([...top, ...rest, ...others])).toBe(spending)
    }
    expect(patternSpending(month, '2026-12', TODAY, false)).toBe(monthSpending(month, '2026-12', TODAY).amount)
    expect(patternSpending(month, '2026-12', TODAY, false)).toBe(343_000)
    expect(patternSpending(month, '2026-12', TODAY, true)).toBe(3_000)
  })
})

describe('weeklyTotals', () => {
  it('일~토로 나누고 달의 처음에서 자르며 아직 오지 않은 주는 뺀다', () => {
    const weeks = weeklyTotals(month, '2026-12', TODAY) // 1일이 화요일
    expect(weeks.map((w) => [w.from, w.to, w.current])).toEqual([
      [1, 5, false],
      [6, 12, false],
      [13, 19, false],
      [20, 26, true],
    ])
    expect(weeks.map((w) => w.amount)).toEqual([30_000, 340_000, 0, -27_000])
    expect(topWeek(weeks)?.number).toBe(2)
  })

  it('지난 달은 말일에서 자르고, 아직 오지 않은 달은 주가 없다', () => {
    expect(weeklyTotals(month, '2026-11', TODAY).at(-1)).toMatchObject({ from: 29, to: 30, current: false })
    expect(weeklyTotals(month, '2027-01', TODAY)).toEqual([])
    expect(topWeek([])).toBeNull()
  })
})

describe('비율', () => {
  it('합이 100이 되게 나머지가 큰 순서로 1씩 더한다', () => {
    expect(percentages([1, 1, 1])).toEqual([34, 33, 33])
    expect(percentages([505, 305, 190])).toEqual([51, 30, 19])
    expect(percentages([334, 333, 333]).reduce((a, b) => a + b)).toBe(100)
    expect(percentages([])).toEqual([])
  })

  it('5개와 나머지로 나누고, 취소가 더 큰 분류는 비율에서 뺀다', () => {
    const list = [...month, tx('2026-12-02', 5_000, { category: 'z' }), tx('2026-12-02', -5_000, { category: 'z' })]
    const { top, rest, others } = categoryShares(list, '2026-12', TODAY)
    expect(top.map((c) => c.id)).toEqual(['c', 'e', 'd', 'b', 'a'])
    expect(rest.map((c) => c.id)).toEqual(['g', 'f'])
    expect(others).toEqual([{ id: 'z', amount: 0 }, { id: 'h', amount: -90_000 }])
    expect([...top, ...rest].reduce((s, c) => s + c.percent, 0)).toBe(100)
  })

  it('모두 취소면 비율이 없다', () => {
    const { top, others } = categoryShares([tx('2026-12-02', -5_000)], '2026-12', TODAY)
    expect(top).toEqual([])
    expect(others).toEqual([{ id: 'etc', amount: -5_000 }])
  })
})

describe('weekdayAverages', () => {
  it('안 쓴 날도 세어 나누고 고정·할부는 뺀다', () => {
    // 11/24(화)부터 12/21(월)까지 28일. 화요일이 네 번.
    const list = [
      tx('2026-11-24', 10_000),
      tx('2026-12-01', 30_001),
      tx('2026-12-01', 500_000, { source: 'fixed' }),
    ]
    const result = weekdayAverages(list, '2026-12', '2026-12-21')
    expect(result.days).toBe(28)
    expect(result.averages).toEqual([0, 0, 10_000, 0, 0, 0, 0])
    expect(result.top).toBe(2)
  })

  it('기록이 4주보다 짧으면 요일을 고르지 않는다', () => {
    const result = weekdayAverages([tx('2026-11-24', 10_000)], '2026-12', '2026-12-20')
    expect(result.days).toBe(27)
    expect(result.top).toBeNull()
  })

  it('이번 달과 앞 두 달만 본다', () => {
    const list = [tx('2026-01-01', 999_999), tx('2026-10-03', 13_000)] // 10/3 토요일
    const result = weekdayAverages(list, '2026-12', TODAY)
    expect(result.days).toBe(31 + 30 + 22)
    expect(result.averages[6]).toBe(Math.floor(13_000 / 12))
    expect(result.averages[4]).toBe(0)
  })

  it('첫 기록보다 앞의 달을 볼 때는 센 날이 없다', () => {
    expect(weekdayAverages([tx('2026-12-01', 1)], '2026-09', TODAY)).toMatchObject({ days: 0, top: null })
  })
})

describe('categoryChanges', () => {
  const list = [
    tx('2026-11-05', 100_000, { category: 'fashion' }),
    tx('2026-11-23', 900_000, { category: 'fashion' }), // 같은 날짜 뒤
    tx('2026-11-07', 80_000, { category: 'delivery' }),
    tx('2026-12-02', 152_000, { category: 'fashion' }),
    tx('2026-12-03', 49_000, { category: 'delivery' }),
    tx('2026-12-04', 9_999, { category: 'small' }),
  ]

  it('지난달 같은 날까지와 견준다', () => {
    expect(categoryChanges(list, '2026-12', TODAY)).toEqual({
      up: { id: 'fashion', difference: 52_000 },
      down: { id: 'delivery', difference: -31_000 },
    })
  })

  it('1만원 미만 차이는 보이지 않는다', () => {
    const small = [tx('2026-11-01', 10_000), tx('2026-12-01', 19_999)]
    expect(categoryChanges(small, '2026-12', TODAY)).toEqual({ up: null, down: null })
  })

  it('지난달 기록이 없으면 비교하지 않는다', () => {
    expect(categoryChanges([tx('2026-12-01', 50_000)], '2026-12', TODAY)).toEqual({ up: null, down: null })
  })
})

describe('frequentPlaces', () => {
  it('띄어쓰기, (주), 별명을 묶고 취소는 횟수에 넣지 않는다', () => {
    const list = [
      tx('2026-12-01', 20_000, { merchant: '주식회사 우아한형제들' }),
      tx('2026-12-02', 15_000, { merchant: '배달의 민족' }),
      tx('2026-12-03', 18_000, { merchant: '배민', category: 'delivery' }),
      tx('2026-12-04', -15_000, { merchant: '배민', category: 'delivery' }),
      tx('2026-12-05', 3_000, { merchant: '편의 점' }),
      tx('2026-12-06', 4_000, { merchant: '(주)편의점' }),
      tx('2026-12-07', 100_000, { merchant: '한번' }),
      tx('2026-12-08', 900, { merchant: '싼곳' }),
      tx('2026-12-09', 5_000, { merchant: '' }),
    ]
    expect(frequentPlaces(list, '2026-12', TODAY)).toEqual([
      { name: '배민', count: 3, amount: 38_000, category: 'delivery' },
      { name: '(주)편의점', count: 2, amount: 7_000, category: 'etc' },
      { name: '한번', count: 1, amount: 100_000, category: 'etc' },
    ])
  })
})

describe('subjectParticle', () => {
  it('받침을 본다', () => {
    expect(['주거·공과금', '배달', '미분류', 'OTT'].map(subjectParticle)).toEqual(['이', '이', '가', '이(가)'])
  })
})

describe('지출이 없는 달', () => {
  it('저축과 예정만 있으면 기록이 없는 것으로 본다', () => {
    const list = [tx('2026-12-01', 1_000, { kind: 'saving' }), tx(addDays(TODAY, 1), 1_000)]
    expect(hasSpending(list, '2026-12', TODAY)).toBe(false)
    expect(frequentPlaces(list, '2026-12', TODAY)).toEqual([])
    expect(categoryShares(list, '2026-12', TODAY)).toEqual({ top: [], rest: [], others: [] })
  })
})
