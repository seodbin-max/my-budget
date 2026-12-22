import { describe, expect, it } from 'vitest'
import { committedParts } from './budgetView'
import { changeFixedAmount, fixedAmount, type FixedRule } from './fixed'
import { installmentCharges, splitAmount, type Installment } from './installment'
import type { MonthData } from './monthly'
import { fixedRows, installmentRows, nextFixedCharge, payOffMinDate, rounds } from './plans'
import type { Transaction } from './transaction'

// 지어낸 데이터
const today = '2026-12-22'

const rule = (id: string, day: number, amount: number, extra: Partial<FixedRule> = {}): FixedRule => ({
  id, kind: 'expense', name: id, payment: '이체', category: 'etc', day, startMonth: '2026-10', endMonth: null,
  amounts: [{ from: '2026-10', amount }], variable: false, skipped: [], ...extra,
})

const installment = (id: string, extra: Partial<Installment> = {}): Installment => ({
  id, merchant: id, payment: 'card', category: 'etc', purchaseDate: '2026-09-10', total: 1_200_000, months: 12,
  amounts: splitAmount(1_200_000, 12), startFrom: 1, status: 'active', ...extra,
})

const stored = (id: string, date: string, amount: number, extra: Partial<Transaction> = {}): Transaction => ({
  id, date, amount, payment: '이체', merchant: id, item: '', category: 'etc', memo: '', kind: 'expense',
  source: 'fixed', needsCheck: false, ...extra,
})

const data = (part: Partial<MonthData>): MonthData => ({
  transactions: [], installments: [], fixedRules: [], budgets: [], ...part,
})

describe('고정 목록', () => {
  const rules = [
    rule('전기', 25, 50_000, { variable: true }),
    rule('보험', 5, 120_000),
    rule('가스', 10, 40_000, { variable: true }),
    rule('적금', 28, 300_000, { kind: 'saving', category: '' }),
  ]
  const d = data({
    fixedRules: rules,
    transactions: [
      stored('보험:2026-12', '2026-12-05', 120_000),
      stored('가스:2026-12', '2026-12-10', 40_000, { needsCheck: true }),
    ],
  })

  it('날짜순이고 상태를 구분하며 합계가 고정 금액과 같다', () => {
    const { expense, saving } = fixedRows(d, today)
    expect(expense.map((r) => [r.name, r.status, r.estimated])).toEqual([
      ['보험', 'paid', false],
      ['가스', 'check', false],
      ['전기', 'planned', true],
    ])
    expect(expense.reduce((sum, r) => sum + r.amount, 0)).toBe(committedParts(d, '2026-12', today).fixed)
    expect(saving.map((r) => [r.name, r.status])).toEqual([['적금', 'planned']])
  })

  it('건너뛴 달과 아직 시작 전인 규칙은 다음에 나갈 날을 보여준다', () => {
    const { expense } = fixedRows(
      data({
        fixedRules: [
          rule('건너뜀', 5, 10_000, { skipped: ['2026-12'] }),
          rule('새로', 1, 20_000, { startMonth: '2027-02', amounts: [{ from: '2027-02', amount: 20_000 }] }),
          rule('끝남', 1, 30_000, { endMonth: '2026-11' }),
        ],
      }),
      today,
    )
    expect(expense.map((r) => [r.name, r.status, r.date])).toEqual([
      ['건너뜀', 'skipped', '2027-01-05'],
      ['새로', 'later', '2027-02-01'],
    ])
  })

  it('이어서 건너뛴 달을 넘어 다음 달을 찾는다', () => {
    const skipped = rule('a', 31, 1, { skipped: ['2026-12', '2027-01'] })
    expect(nextFixedCharge(skipped, '2026-12', [])?.date).toBe('2027-02-28')
    expect(nextFixedCharge(rule('b', 1, 1, { endMonth: '2026-11' }), '2026-12', [])).toBeNull()
  })

  it('규칙 없이 옮겨 온 고정 기록도 목록에 있다', () => {
    const { expense } = fixedRows(data({ transactions: [stored('옛', '2026-12-01', 7_000)] }), today)
    expect(expense.map((r) => [r.name, r.rule])).toEqual([['옛', undefined]])
  })
})

describe('할부 목록', () => {
  const view = (i: Installment, extra: Transaction[] = [], now = today) =>
    installmentRows(data({ installments: [i], transactions: [...installmentCharges(i).filter((t) => t.date <= now), ...extra] }), now)[0]!

  it('전체, 남은 금액, 기간, 회차가 회차 합계와 맞는다', () => {
    const i = installment('노트북')
    const row = view(i)
    expect(row).toMatchObject({
      state: 'active', startMonth: '2026-09', endMonth: '2027-08', paid: 4, remaining: 800_000,
      thisMonth: 100_000, planned: false, closed: false,
    })
    const list = rounds(i, today)
    expect(list).toHaveLength(12)
    expect(list.reduce((sum, r) => sum + r.amount, 0)).toBe(i.total)
    expect(list.filter((r) => r.status === 'planned').reduce((sum, r) => sum + r.amount, 0)).toBe(row.remaining)
  })

  it('이번 달 회차가 날짜 전이면 예정', () => {
    expect(view(installment('a', { purchaseDate: '2026-09-30' }))).toMatchObject({ thisMonth: 100_000, planned: true })
  })

  it('앱에 넣기 전 회차', () => {
    const i = installment('a', { startFrom: 3 })
    expect(rounds(i, today).map((r) => r.status).slice(0, 5)).toEqual(['before', 'before', 'paid', 'paid', 'planned'])
  })

  it('마지막 회차를 낸 달에는 남아 있고 다음 달부터 접는다', () => {
    const i = installment('a', { purchaseDate: '2026-11-10', total: 2000, months: 2, amounts: [1000, 1000] })
    expect(view(i)).toMatchObject({ state: 'done', closed: false, thisMonth: 1000 })
    expect(view(i, [], '2027-01-05')).toMatchObject({ state: 'done', closed: true })
  })

  it('한 번에 갚은 달에는 갚은 금액이 이번 달 몫', () => {
    const i = installment('a', { status: 'paidOff', amounts: splitAmount(1_200_000, 12).slice(0, 4) })
    const payoff = stored('a:payoff', '2026-12-20', 800_000, { source: 'installment' })
    expect(view(i, [payoff])).toMatchObject({ state: 'paidOff', remaining: 0, thisMonth: 900_000, closed: false })
  })

  it('취소한 할부는 남은 돈이 없다', () => {
    const i = installment('a', { status: 'cancelled', purchaseDate: '2026-08-10', amounts: splitAmount(1_200_000, 12).slice(0, 2) })
    expect(view(i)).toMatchObject({ state: 'cancelled', remaining: 0, thisMonth: 0, closed: true })
  })

  it('갚은 날짜는 들어간 마지막 회차부터', () => {
    expect(payOffMinDate(installment('a'), today)).toBe('2026-12-10')
    expect(payOffMinDate(installment('a', { purchaseDate: '2026-12-30' }), today)).toBe('2026-12-30')
    expect(payOffMinDate(installment('a', { startFrom: 6 }), today)).toBe('2026-09-10')
  })
})

describe('이번 달만 바꾼 다음 달 금액', () => {
  const nextAmount = (variable: boolean, recorded: Transaction[]) => {
    const changed = changeFixedAmount(rule('a', 25, 50_000, { variable }), '2026-12', 61_000, 'once')
    return fixedAmount(changed, '2027-01', recorded)
  }

  it('달라지는 금액은 고친 금액을 따른다(들어가기 전에도)', () => {
    expect(nextAmount(true, [])).toBe(61_000)
    expect(nextAmount(true, [stored('a:2026-12', '2026-12-25', 61_000)])).toBe(61_000)
  })

  it('정해진 금액은 원래대로 돌아간다', () => {
    expect(nextAmount(false, [])).toBe(50_000)
  })
})
