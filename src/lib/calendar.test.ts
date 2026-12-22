import { describe, expect, it } from 'vitest'
import { calendarDays, calendarWeeks, cellWon, heavyDay } from './calendar'
import { addDays } from './date'
import type { MonthData } from './monthly'
import { monthSaving, monthSpending } from './summary'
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
const data = (transactions: Transaction[], extra: Partial<MonthData> = {}): MonthData => ({
  transactions,
  installments: [],
  fixedRules: [],
  budgets: [],
  ...extra,
})
/** date 앞의 count일에 amount씩 */
const before = (date: string, count: number, amount = 10_000) =>
  Array.from({ length: count }, (_, i) => tx(addDays(date, -(i + 1)), amount))

describe('calendarWeeks', () => {
  it('6주짜리 달은 6줄이고 날짜가 모두 있다', () => {
    const weeks = calendarWeeks('2026-08') // 1일이 토요일, 31일까지
    expect(weeks).toHaveLength(6)
    expect(weeks[0]).toEqual([null, null, null, null, null, null, '2026-08-01'])
    expect(weeks[5]).toEqual(['2026-08-30', '2026-08-31', null, null, null, null, null])
    expect(weeks.flat().filter(Boolean)).toHaveLength(31)
  })

  it('2월: 일요일에 시작하는 28일은 4줄, 윤년은 29일', () => {
    expect(calendarWeeks('2026-02')).toHaveLength(4)
    expect(calendarWeeks('2028-02').flat().filter(Boolean).at(-1)).toBe('2028-02-29')
  })
})

describe('heavyDay', () => {
  const day = '2026-12-20'

  it('보통 하루의 3배부터 많이 쓴 날', () => {
    expect(heavyDay([...before(day, 14), tx(day, 30_000)], day)).toEqual({ usual: 10_000 })
    expect(heavyDay([...before(day, 14), tx(day, 29_999)], day)).toBeNull()
  })

  it('지출한 날이 14일보다 적으면 표시하지 않는다', () => {
    expect(heavyDay([...before(day, 13), tx(day, 1_000_000)], day)).toBeNull()
  })

  it('앞 90일만 본다', () => {
    const old = tx(addDays(day, -91), 10_000)
    const edge = tx(addDays(day, -90), 10_000)
    expect(heavyDay([...before(day, 13), old, tx(day, 30_000)], day)).toBeNull()
    expect(heavyDay([...before(day, 13), edge, tx(day, 30_000)], day)).not.toBeNull()
  })

  it('짝수 날이면 가운데 두 값의 평균(소수는 버려 보여준다)', () => {
    const list = [...before(day, 7, 10_000), ...before(addDays(day, -7), 7, 10_001)]
    expect(heavyDay([...list, tx(day, 30_001)], day)).toBeNull() // 10,000.5의 3배 = 30,001.5
    expect(heavyDay([...list, tx(day, 30_002)], day)).toEqual({ usual: 10_000 })
  })

  it('고정·할부와 저축은 견주는 금액에 넣지 않는다', () => {
    const extra = [
      tx(day, 500_000, { source: 'fixed' }),
      tx(day, 500_000, { source: 'installment' }),
      tx(day, 500_000, { kind: 'saving' }),
      tx(day, 20_000),
    ]
    expect(heavyDay([...before(day, 14), ...extra], day)).toBeNull()
  })

  it('고정·할부만 나간 날은 보통 하루와 14일에 세지 않는다', () => {
    const fixedOnly = Array.from({ length: 20 }, (_, i) => tx(addDays(day, -(i + 20)), 90_000, { source: 'fixed' }))
    expect(heavyDay([...before(day, 13), ...fixedOnly, tx(day, 30_000)], day)).toBeNull()
    expect(heavyDay([...before(day, 14), ...fixedOnly, tx(day, 30_000)], day)).toEqual({ usual: 10_000 })
  })
})

describe('calendarDays', () => {
  const today = '2026-12-22'

  it('날짜별 지출 합계가 이번 달 지출과 같고 저축은 섞이지 않는다', () => {
    const list = [
      tx('2026-12-01', 12_000),
      tx('2026-12-01', -2_000),
      tx('2026-12-05', 120_000, { source: 'fixed' }),
      tx('2026-12-10', 200_000, { kind: 'saving' }),
      tx('2026-12-22', 7_000),
      tx('2026-12-24', 9_000),
      tx('2026-11-30', 1_000),
    ]
    const days = [...calendarDays(data(list), '2026-12', today).values()]
    const sum = (key: 'spent' | 'saving') => days.reduce((s, d) => s + (d[key] ?? 0), 0)
    expect(sum('spent')).toBe(monthSpending(list, '2026-12', today).amount)
    expect(sum('saving')).toBe(monthSaving(list, '2026-12', today).amount)
    expect(days[0]!.spent).toBe(10_000)
    expect(days[9]!.spent).toBeNull()
    expect(days[23]).toMatchObject({ spent: null, planned: 9_000 })
  })

  it('앞으로 나갈 고정은 예정으로만 보인다', () => {
    const rule = {
      id: 'r1',
      kind: 'expense' as const,
      name: '월세',
      payment: '이체',
      category: 'etc',
      day: 31,
      startMonth: '2026-12',
      endMonth: null,
      amounts: [{ from: '2026-12', amount: 500_000 }],
      variable: false,
      skipped: [],
    }
    const day = calendarDays(data([], { fixedRules: [rule] }), '2026-12', today).get('2026-12-31')!
    expect(day).toMatchObject({ spent: null, planned: 500_000 })
    const february = calendarDays(data([], { fixedRules: [rule] }), '2027-02', today)
    expect(february.get('2027-02-28')!.planned).toBe(500_000)
  })
})

describe('cellWon', () => {
  it('좁은 칸에 들어가게 줄인다', () => {
    expect([9_500, 1_234_567, 12_340_000, 100_000_000, 123_456_789, -200_000_000].map(cellWon)).toEqual([
      '9,500', '123만', '1234만', '1억', '1.2억', '-2억',
    ])
  })
})
