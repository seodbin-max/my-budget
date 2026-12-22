import { describe, expect, it } from 'vitest'
import type { FixedRule } from './fixed'
import { monthNumbers, upcomingCharges, variableCategoryTotals, type MonthData } from './monthly'
import type { Transaction } from './transaction'

// 모두 지어낸 데이터
let n = 0
function tx(date: string, amount: number, extra: Partial<Transaction> = {}): Transaction {
  n += 1
  return {
    id: `t${n}`,
    date,
    amount,
    payment: '현금',
    merchant: '가게',
    item: '',
    category: 'food',
    memo: '',
    kind: 'expense',
    source: 'manual',
    needsCheck: false,
    ...extra,
  }
}

function rule(id: string, day: number, amount: number, extra: Partial<FixedRule> = {}): FixedRule {
  return {
    id,
    kind: 'expense',
    name: id,
    payment: '이체',
    category: 'home',
    day,
    startMonth: '2026-12',
    endMonth: null,
    amounts: [{ from: '2026-12', amount }],
    variable: false,
    skipped: [],
    ...extra,
  }
}

const today = '2026-12-22'

const data: MonthData = {
  transactions: [
    tx('2026-12-05', 250000, { id: 'rent:2026-12', source: 'fixed' }),
    tx('2026-12-10', 100000, { id: 'i1:1', source: 'installment' }),
    tx('2026-12-15', 450000),
  ],
  installments: [],
  fixedRules: [rule('rent', 5, 250000), rule('phone', 25, 50000)],
  budgets: [{ month: '2026-12', scope: 'once', category: null, amount: 1500000 }],
}

const withBudget = (amount: number, spent: number): MonthData => ({
  transactions: [tx('2026-12-15', spent)],
  installments: [],
  fixedRules: [],
  budgets: [{ month: '2026-12', scope: 'once', category: null, amount }],
})

describe('이번 달 숫자', () => {
  it('기획서 5-2 확인 예시', () => {
    expect(monthNumbers(data, '2026-12', today)).toEqual({
      spending: 800000,
      upcoming: 50000,
      committed: 400000,
      variableSpending: 450000,
      livingBudget: { budget: 1500000, living: 1100000, remaining: 650000, status: 'ok' },
    })
  })
  it('예산이 없으면 생활비를 계산하지 않는다', () => {
    expect(monthNumbers({ ...data, budgets: [] }, '2026-12', today).livingBudget).toBeNull()
  })
  it('고정 저축은 지출, 예정, 숨만 쉬어도에 넣지 않는다', () => {
    const saving = rule('save', 25, 200000, { kind: 'saving' })
    const past = tx('2026-12-01', 200000, { kind: 'saving', source: 'fixed' })
    const result = monthNumbers(
      { ...data, transactions: [...data.transactions, past], fixedRules: [...data.fixedRules, saving] },
      '2026-12',
      today,
    )
    expect(result).toEqual(monthNumbers(data, '2026-12', today))
  })
  it('예정에는 이번 달 할부 회차도 넣는다', () => {
    const list = upcomingCharges(
      {
        ...data,
        installments: [
          {
            id: 'i2',
            merchant: '가게',
            payment: '현금',
            category: 'etc',
            purchaseDate: '2026-11-28',
            total: 60000,
            months: 2,
            amounts: [30000, 30000],
            startFrom: 1,
            status: 'active',
          },
        ],
      },
      '2026-12',
      today,
    )
    expect(list.map((t) => [t.id, t.date])).toEqual([
      ['phone:2026-12', '2026-12-25'],
      ['i2:2', '2026-12-28'],
    ])
  })
  it.each([
    [79, 'ok'],
    [80, 'caution'],
    [100, 'caution'],
    [101, 'over'],
  ])('생활비의 %i%를 쓰면 %s', (percent, expected) => {
    expect(monthNumbers(withBudget(100000, percent * 1000), '2026-12', today).livingBudget?.status).toBe(expected)
  })
  it('분류별 예산의 합이 생활비이고 전체 예산은 고정·할부를 더한 값', () => {
    const budgets = [
      ...data.budgets,
      { month: '2026-11', scope: 'onward' as const, category: 'etc', amount: 600000 },
      { month: '2026-12', scope: 'once' as const, category: 'delivery', amount: 200000 },
    ]
    expect(monthNumbers({ ...data, budgets }, '2026-12', today).livingBudget).toEqual({
      budget: 1200000,
      living: 800000,
      remaining: 350000,
      status: 'ok',
    })
    // 분류별 예산이 없던 달은 그대로다.
    expect(monthNumbers({ ...data, budgets }, '2026-10', today).livingBudget).toBeNull()
  })
  it('생활비가 0 이하이면 고정비가 예산보다 많은 상태', () => {
    expect(monthNumbers({ ...data, budgets: withBudget(400000, 0).budgets }, '2026-12', today).livingBudget).toEqual({
      budget: 400000,
      living: 0,
      remaining: -450000,
      status: 'fixedOver',
    })
  })
})

describe('분류별 예산과 비교할 지출', () => {
  it('고정·할부를 뺀다', () => {
    expect(variableCategoryTotals(data.transactions, '2026-12', today)).toEqual(
      new Map([['food', { amount: 450000, count: 1 }]]),
    )
  })
})
