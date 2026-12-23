// 지어낸 데이터만 쓴다.
import { describe, expect, it } from 'vitest'
import { cleanCard, newCard } from './cards'
import { splitAmount, type Installment } from './installment'
import {
  activePerformances,
  cardPerformance,
  goalStatus,
  overrideFor,
  periodOf,
  previousPeriod,
  type PerfData,
} from './performance'
import type { Card } from './records'
import type { Transaction } from './transaction'

const TODAY = '2026-12-22'

const card = (changes: Partial<Card> = {}): Card => ({ ...newCard([]), id: 'c1', name: '신한', goals: [300_000], ...changes })

let serial = 0
const tx = (date: string, amount: number, changes: Partial<Transaction> = {}): Transaction => ({
  id: `t${++serial}`,
  date,
  amount,
  payment: 'c1',
  merchant: '가게',
  item: '',
  category: 'food',
  memo: '',
  kind: 'expense',
  source: 'manual',
  needsCheck: false,
  ...changes,
})

const plan = (changes: Partial<Installment> = {}): Installment => ({
  id: 'i1',
  merchant: '노트북',
  payment: 'c1',
  category: 'etc',
  purchaseDate: '2026-12-10',
  total: 1_200_000,
  months: 12,
  amounts: splitAmount(1_200_000, 12),
  startFrom: 1,
  status: 'active',
  ...changes,
})

const data = (changes: Partial<PerfData> = {}): PerfData => ({
  transactions: [],
  installments: [],
  fixedRules: [],
  budgets: [],
  cards: [],
  ...changes,
})

const of = (c: Card, d: Partial<PerfData>, today = TODAY) => cardPerformance(c, data(d), today)

describe('기획서 5-9 확인 예시', () => {
  it('목표 30만 / 쓴 금액 255,000 / 할부 10만 제외 → 인정 155,000, 남은 145,000, 52%', () => {
    const p = of(card({ installmentMode: 'exclude' }), {
      transactions: [tx('2026-12-05', 155_000)],
      installments: [plan()],
    })
    expect(p.current.used).toBe(255_000)
    expect(p.current.counted).toBe(155_000)
    expect(p.current.excluded).toBe(100_000)
    expect(p.status).toMatchObject({ remaining: 145_000, percent: 52, done: false, reached: null })
    expect(p.daysLeft).toBe(9)
  })
})

describe('넣는 것', () => {
  it('저축, 계좌이체, 현금, 다른 카드, 앞 날짜는 세지 않는다', () => {
    const p = of(card(), {
      transactions: [
        tx('2026-12-01', 10_000),
        tx('2026-12-02', 1, { kind: 'saving' }),
        tx('2026-12-02', 2, { payment: '이체' }),
        tx('2026-12-02', 3, { payment: '현금' }),
        tx('2026-12-02', 4, { payment: 'c2' }),
        tx('2026-12-23', 5),
      ],
    })
    expect(p.current.used).toBe(10_000)
  })

  it('빠지는 분류는 빼고, 결제마다 정한 넣기 / 빼기가 먼저다', () => {
    const p = of(card({ excludedCategories: ['tax'] }), {
      transactions: [
        tx('2026-12-01', 10_000, { category: 'tax' }),
        tx('2026-12-02', 20_000, { category: 'tax', perfOverride: 'include' }),
        tx('2026-12-03', 40_000, { perfOverride: 'exclude' }),
        tx('2026-12-04', 80_000),
      ],
    })
    expect(p.current.counted).toBe(100_000)
    expect(p.current.items.map((i) => i.excluded)).toEqual([null, 'manual', null, 'category'])
  })

  it('누른 값이 카드 규칙과 같아지면 표시를 지운다', () => {
    const c = card({ excludedCategories: ['tax'] })
    const item = (category: string) => ({ category, target: { type: 'transaction' as const, id: 'x' } })
    expect(overrideFor(c, item('tax'), true)).toBe('include')
    expect(overrideFor(c, item('tax'), false)).toBeNull()
    expect(overrideFor(c, item('food'), false)).toBe('exclude')
    expect(overrideFor(c, item('food'), true)).toBeNull()
  })
})

describe('취소 (D103)', () => {
  const at = card({ periodStartDay: 1 })

  it('같은 가맹점, 같은 금액의 원래 결제 기간에서 뺀다', () => {
    const p = of(at, { transactions: [tx('2026-11-30', 50_000), tx('2026-12-03', -50_000)] })
    expect(p.current.counted).toBe(0)
    expect(p.previous?.counted).toBe(0)
  })

  it('원래 결제를 못 찾으면 취소한 날의 기간에서 뺀다', () => {
    const p = of(at, { transactions: [tx('2026-11-30', 50_000), tx('2026-12-03', -20_000)] })
    expect(p.current.counted).toBe(-20_000)
    expect(p.previous?.counted).toBe(50_000)
  })

  it('한 결제는 한 번만 짝이 되고 가장 최근 것부터 짝이 된다', () => {
    const p = of(at, {
      transactions: [tx('2026-11-10', 5_000), tx('2026-12-01', 5_000), tx('2026-12-02', -5_000), tx('2026-12-03', -5_000)],
    })
    expect(p.current.counted).toBe(0)
    expect(p.previous?.counted).toBe(0)
  })

  it('빠진 결제를 취소하면 인정 금액에서 빼지 않는다', () => {
    const p = of(card({ excludedCategories: ['tax'] }), {
      transactions: [
        tx('2026-12-01', 30_000, { category: 'tax' }),
        tx('2026-12-02', -30_000, { category: 'food' }),
        tx('2026-12-03', 10_000),
      ],
    })
    expect(p.current.counted).toBe(10_000)
  })
})

describe('할부 방식', () => {
  // 2026-09-10에 1,200,000원 12개월
  const old = plan({ purchaseDate: '2026-09-10' })

  it('전액: 이용한 달의 기간에 전체 금액', () => {
    const p = of(card(), { installments: [plan()] })
    expect(p.current.counted).toBe(1_200_000)
    expect(of(card(), { installments: [old] }).current.counted).toBe(0)
    expect(of(card(), { installments: [old] }, '2026-09-30').current.counted).toBe(1_200_000)
  })

  it('매달 회차: 그 기간의 회차만. 반영 시작 전 회차도 지난 기간에 센다', () => {
    const p = of(card({ installmentMode: 'monthly' }), { installments: [{ ...old, startFrom: 4 }] })
    expect(p.current.counted).toBe(100_000)
    expect(p.previous?.counted).toBe(100_000)
  })

  it('매달 회차: 아직 날짜가 안 된 회차는 세지 않는다', () => {
    const p = of(card({ installmentMode: 'monthly' }), { installments: [old] }, '2026-12-09')
    expect(p.current.counted).toBe(0)
  })

  it('제외: 0원. 한 건만 넣으면 전액을 이용한 날의 기간에 (D104)', () => {
    const exclude = card({ installmentMode: 'exclude' })
    expect(of(exclude, { installments: [plan()] }).current.counted).toBe(0)
    expect(of(exclude, { installments: [plan({ perfOverride: 'include' })] }).current.counted).toBe(1_200_000)
    expect(of(exclude, { installments: [{ ...old, perfOverride: 'include' }] }).current.used).toBe(0)
  })

  it('전액, 매달 카드에서 직접 뺄 수 있다', () => {
    const p = of(card(), { installments: [plan({ perfOverride: 'exclude' })] })
    expect(p.current.counted).toBe(0)
    expect(p.current.items[0]?.excluded).toBe('manual')
  })

  it('저장된 회차 거래를 두 번 세지 않고, 한 번에 갚은 금액은 세지 않는다 (D105)', () => {
    const paidOff = { ...old, amounts: old.amounts.slice(0, 3), status: 'paidOff' as const }
    const transactions = [
      tx('2026-11-10', 100_000, { id: 'i1:3', source: 'installment' }),
      tx('2026-12-01', 900_000, { id: 'i1:payoff', source: 'installment' }),
    ]
    const monthly = of(card({ installmentMode: 'monthly' }), { installments: [paidOff], transactions })
    expect(monthly.current.counted).toBe(0)
    expect(monthly.previous?.counted).toBe(100_000)
    expect(of(card(), { installments: [paidOff], transactions }).current.counted).toBe(0)
  })
})

describe('기간 시작일', () => {
  it('시작일부터 다음 달 시작일 전날까지', () => {
    expect(periodOf(15, '2026-12-14')).toEqual({ start: '2026-11-15', end: '2026-12-14' })
    expect(periodOf(15, '2026-12-15')).toEqual({ start: '2026-12-15', end: '2027-01-14' })
    expect(periodOf(1, '2027-01-01')).toEqual({ start: '2027-01-01', end: '2027-01-31' })
  })

  it('31일 시작은 없는 달에 말일', () => {
    expect(periodOf(31, '2027-02-28')).toEqual({ start: '2027-02-28', end: '2027-03-30' })
    expect(previousPeriod(31, periodOf(31, '2027-02-28'))).toEqual({ start: '2027-01-31', end: '2027-02-27' })
  })

  it('시작일을 바꾸면 세는 결제가 달라진다', () => {
    const transactions = [tx('2026-12-14', 1_000), tx('2026-12-15', 2_000)]
    expect(of(card(), { transactions }).current.counted).toBe(3_000)
    const p = of(card({ periodStartDay: 15 }), { transactions })
    expect(p.current.counted).toBe(2_000)
    expect(p.previous?.counted).toBe(1_000)
    expect(p.daysLeft).toBe(23)
  })
})

describe('여러 단계 목표', () => {
  const goals = [300_000, 500_000]
  it('못 채운 가장 가까운 단계까지 남은 금액', () => {
    expect(goalStatus(100_000, goals)).toMatchObject({ goal: 300_000, remaining: 200_000, reached: null })
    expect(goalStatus(300_000, goals)).toMatchObject({ goal: 500_000, remaining: 200_000, reached: 300_000, done: false })
    expect(goalStatus(500_000, goals)).toMatchObject({ remaining: 0, percent: 100, reached: 500_000, done: true })
  })

  it('1원이 모자라면 100%가 아니고, 음수는 0%', () => {
    expect(goalStatus(299_999, goals)?.percent).toBe(99)
    expect(goalStatus(-1_000, goals)).toMatchObject({ percent: 0, remaining: 301_000 })
  })

  it('목표가 없으면 쓴 금액만', () => {
    expect(goalStatus(10_000, [])).toBeNull()
  })
})

describe('예정된 고정지출', () => {
  const rule = {
    id: 'r1',
    kind: 'expense' as const,
    name: '통신비',
    payment: 'c1',
    category: 'net',
    day: 25,
    startMonth: '2026-12',
    endMonth: null,
    amounts: [{ from: '2026-12', amount: 55_000 }],
    variable: false,
    skipped: [],
  }

  it('인정 금액에 넣지 않고 따로 알린다', () => {
    const p = of(card(), { fixedRules: [rule] })
    expect(p.current.counted).toBe(0)
    expect(p.pending).toBe(55_000)
  })

  it('빠지는 분류면 알리지 않고, 기간을 벗어나면 넣지 않는다', () => {
    expect(of(card({ excludedCategories: ['net'] }), { fixedRules: [rule] }).pending).toBe(0)
    expect(of(card({ periodStartDay: 24 }), { fixedRules: [rule] }).pending).toBe(0)
  })
})

describe('카드 목록', () => {
  it('종료한 카드는 빼고 순서대로', () => {
    const cards = [card({ id: 'b', order: 1 }), card({ id: 'x', active: false }), card({ id: 'a', order: 0 })]
    expect(activePerformances(data({ cards }), TODAY).map((p) => p.card.id)).toEqual(['a', 'b'])
  })

  it('저장할 때 이름을 다듬고 목표를 정리한다', () => {
    const clean = cleanCard(card({ name: ' 새 카드 ', goals: [500_000, 0, 300_000, 500_000], aliases: ['새', ' ', '새'] }), [])
    expect(clean).toMatchObject({ name: '새 카드', goals: [300_000, 500_000], aliases: ['새'] })
    expect(() => cleanCard(card({ name: ' ' }), [])).toThrow('이름')
    expect(() => cleanCard(card({ id: 'new' }), [card()])).toThrow('같은 이름')
  })
})
