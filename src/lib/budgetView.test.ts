import { describe, expect, it } from 'vitest'
import type { Budget } from './budget'
import { committedParts, monthResults, previousMonthSummary } from './budgetView'
import type { FixedRule } from './fixed'
import type { MonthData } from './monthly'
import type { Transaction } from './transaction'

// 지어낸 데이터
const today = '2026-12-22'
let id = 0
const tx = (date: string, amount: number, more: Partial<Transaction> = {}): Transaction => ({
  id: `t${++id}`, date, amount, payment: '현금', merchant: '가게', item: '', category: 'etc', memo: '',
  kind: 'expense', source: 'manual', needsCheck: false, ...more,
})
const rule: FixedRule = {
  id: 'r1', kind: 'expense', name: '전기', payment: '현금', category: 'home', day: 25, startMonth: '2026-12',
  endMonth: null, amounts: [{ from: '2026-12', amount: 50000 }], variable: false, skipped: [],
}
const budget = (month: string, amount: number, scope: Budget['scope'] = 'onward'): Budget => ({
  month, scope, amount, category: null,
})
const data = (transactions: Transaction[], budgets: Budget[] = [], fixedRules: FixedRule[] = []): MonthData => ({
  transactions, budgets, fixedRules, installments: [],
})

describe('고정과 할부 나누기', () => {
  it('나간 것과 예정된 것을 더하고 다른 지출, 저축, 다른 달은 뺀다', () => {
    const list = [
      tx('2026-12-01', 250000, { source: 'fixed' }),
      tx('2026-12-05', 100000, { source: 'installment' }),
      tx('2026-12-06', 9000),
      tx('2026-12-06', 70000, { source: 'fixed', kind: 'saving' }),
      tx('2026-11-01', 250000, { source: 'fixed' }),
    ]
    expect(committedParts(data(list, [], [rule]), '2026-12', today)).toEqual({ fixed: 300000, installment: 100000 })
  })
})

describe('지난달 예산과 쓴 돈', () => {
  const list = [tx('2026-11-03', 1_320_000), tx('2026-12-01', 1000)]
  it('둘 다 보인다', () => {
    expect(previousMonthSummary(data(list, [budget('2026-11', 1_400_000)]), '2026-12', today)).toEqual({
      month: '2026-11', budget: 1_400_000, spent: 1_320_000,
    })
  })
  it('없는 것은 null, 둘 다 없으면 null', () => {
    expect(previousMonthSummary(data(list), '2026-12', today)).toEqual({ month: '2026-11', budget: null, spent: 1_320_000 })
    expect(previousMonthSummary(data([]), '2026-12', today)).toBeNull()
  })
})

describe('월별 결과', () => {
  const list = [
    tx('2026-09-01', 5000),
    tx('2026-10-05', 145000),
    tx('2026-11-05', 20000),
    tx('2026-12-05', 30000),
  ]
  it('예산이 있는 달만, 최근 달부터. 넘으면 음수', () => {
    const budgets = [budget('2026-10', 100000)]
    expect(monthResults(data(list, budgets, [rule]), today)).toEqual([
      { month: '2026-12', remaining: 20000 },
      { month: '2026-11', remaining: 80000 },
      { month: '2026-10', remaining: -45000 },
    ])
  })
  it('예산이 없으면 비어 있다', () => {
    expect(monthResults(data(list), today)).toEqual([])
  })
  it.each(['once', 'onward'] as const)('%s로 바꿔도 지난 달 결과는 그대로', (scope) => {
    const before = [budget('2026-10', 100000)]
    const after = [...before, budget('2026-12', 900000, scope)]
    expect(monthResults(data(list, after), today).slice(1)).toEqual(monthResults(data(list, before), today).slice(1))
    expect(monthResults(data(list, after), today)[0]).toEqual({ month: '2026-12', remaining: 870000 })
  })
})
