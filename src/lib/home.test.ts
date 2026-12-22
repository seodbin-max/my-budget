import { describe, expect, it } from 'vitest'
import { categoryStyle } from './categoryStyle'
import { addDays, weekdayOf } from './date'
import type { FixedRule } from './fixed'
import {
  barParts, categoryHighlights, comparisonLine, dailyAllowance, monthLabel, nextCharge, paymentName, usedPercent,
  weekDays,
} from './home'
import { compactWon } from './money'
import type { Category } from './records'
import type { Transaction } from './transaction'

// 지어낸 데이터
const today = '2026-12-22'
let id = 0
const tx = (date: string, amount: number, more: Partial<Transaction> = {}): Transaction => ({
  id: `t${++id}`, date, amount, payment: '현금', merchant: '가게', item: '', category: 'etc', memo: '',
  kind: 'expense', source: 'manual', needsCheck: false, ...more,
})
const category = (cid: string, name: string): Category => ({
  id: cid, name, icon: '', color: '', order: 0, hidden: false, builtIn: true,
})

describe('날짜와 줄임', () => {
  it('날짜 더하기와 요일', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(weekdayOf('2026-12-22')).toBe(2)
  })
  it('만 단위 줄임은 버린다', () => {
    expect([6500, 10000, 29999, 400000, -32000, 1_234_567, 123_456_789].map(compactWon)).toEqual([
      '6,500', '1만', '2.9만', '40만', '-3.2만', '123만', '12,345만',
    ])
  })
  it('달 이름', () => {
    expect(monthLabel('2026-02', today)).toBe('2월')
    expect(monthLabel('2025-12', today)).toBe('2025년 12월')
  })
})

describe('지난달 비교 문장', () => {
  const list = [tx('2026-10-05', 1000), tx('2026-11-10', 50000), tx('2026-11-30', 7000), tx('2026-12-01', 15000)]
  it('이번 달은 같은 날까지', () => {
    expect(comparisonLine(list, '2026-12', today)).toEqual({ lead: '지난달 이맘때', difference: -35000 })
  })
  it('지난 달은 그 달 전체와 전달 전체', () => {
    expect(comparisonLine(list, '2026-11', today)).toEqual({ lead: '10월', difference: 56000 })
  })
  it('지난달 기록이 없거나 아직 오지 않은 달이면 없다', () => {
    expect(comparisonLine(list, '2026-10', today)).toBeNull()
    expect(comparisonLine(list, '2027-01', today)).toBeNull()
    expect(comparisonLine([], '2026-12', today)).toBeNull()
  })
})

describe('예산', () => {
  const living = { budget: 1_500_000, living: 1_100_000, remaining: 650_000, status: 'ok' as const }
  it('하루에 쓸 수 있는 돈은 오늘을 포함해 나눈다', () => {
    expect(dailyAllowance(650_000, '2026-12', today)).toBe(65_000)
    expect(dailyAllowance(100, '2026-12', '2026-12-29')).toBe(33)
    expect(dailyAllowance(5000, '2026-12', '2026-12-31')).toBe(5000)
    expect(dailyAllowance(0, '2026-12', today)).toBeNull()
    expect(dailyAllowance(1000, '2026-11', today)).toBeNull()
  })
  it('막대 조각과 사용률', () => {
    expect(barParts(living)).toEqual({ committed: 400_000, used: 450_000, remaining: 650_000 })
    expect(barParts({ ...living, remaining: -100 })).toEqual({ committed: 400_000, used: 1_100_100, remaining: 0 })
    expect(usedPercent(living)).toBe(40)
    expect(usedPercent({ ...living, living: 1000, remaining: 199 })).toBe(80)
    expect(usedPercent({ ...living, living: 1000, remaining: 0 })).toBe(100)
    expect(usedPercent({ ...living, living: 1_000_000, remaining: -1 })).toBe(101)
  })
})

describe('이번 주', () => {
  it('일~토, 저축과 앞날은 빼고 달이 걸쳐도 센다', () => {
    const list = [
      tx('2026-12-20', 20000), tx('2026-12-22', 100), tx('2026-12-22', -100), tx('2026-12-21', 5000, { kind: 'saving' }),
      tx('2026-12-23', 9000),
    ]
    expect(weekDays(list, today).map((d) => d.amount)).toEqual([20000, null, 0, null, null, null, null])
    expect(weekDays([tx('2026-12-31', 1)], '2027-01-02').map((d) => d.date)[0]).toBe('2026-12-27')
    expect(weekDays([tx('2026-12-31', 1)], '2027-01-02')[4]).toEqual({ date: '2026-12-31', amount: 1 })
  })
})

describe('어디에 썼나요', () => {
  const categories = ['배달', '카페', '옷', '장보기', '책'].map((name) => category(name, name))
  const spend = (name: string, amount: number) => tx('2026-12-01', amount, { category: name })
  it('배달을 맨 앞에 두고 많이 쓴 3개', () => {
    const result = categoryHighlights(
      [spend('카페', 500), spend('옷', 400), spend('장보기', 300), spend('책', 200), spend('배달', 10)],
      categories, '2026-12', today,
    )!
    expect(result.top.id).toBe('카페')
    expect(result.tiles.map((c) => c.id)).toEqual(['배달', '카페', '옷', '장보기'])
  })
  it('배달이 0원이어도 맨 앞, 취소로 0 이하인 분류는 뺀다', () => {
    const result = categoryHighlights([spend('카페', 500), spend('옷', -400)], categories, '2026-12', today)!
    expect(result.tiles.map((c) => [c.id, c.amount])).toEqual([['배달', 0], ['카페', 500]])
  })
  it('쓴 돈이 없으면 없다', () => {
    expect(categoryHighlights([], categories, '2026-12', today)).toBeNull()
  })
})

describe('다음에 나갈 돈', () => {
  const rule = (day: number): FixedRule => ({
    id: `r${day}`, kind: 'expense', name: `고정${day}`, payment: '이체', category: '', day, startMonth: '2026-12',
    endMonth: null, amounts: [{ from: '2026-12', amount: 1000 }], variable: false, skipped: [],
  })
  const data = (...days: number[]) => ({
    transactions: [], installments: [], budgets: [], fixedRules: days.map(rule),
  })
  it('7일 안의 가장 빠른 1건', () => {
    expect(nextCharge(data(28, 25), today)).toMatchObject({ days: 3, charge: { merchant: '고정25' } })
    expect(nextCharge(data(29), today)).toMatchObject({ days: 7 })
    expect(nextCharge(data(30), today)).toBeNull()
  })
  it('다음 달로 넘어가도 찾는다', () => {
    expect(nextCharge({ ...data(2), transactions: [] }, '2026-12-28')).toMatchObject({
      days: 5, charge: { date: '2027-01-02' },
    })
  })
})

describe('이름과 분류 모양', () => {
  it('결제수단 이름', () => {
    const card = { id: 'c1', name: '파랑카드' } as Parameters<typeof paymentName>[1][number]
    expect([paymentName('c1', [card]), paymentName('이체', []), paymentName('x', [])]).toEqual(['파랑카드', '이체', '카드'])
  })
  it('색은 저장된 색, 없으면 이름, 그래도 없으면 미분류', () => {
    expect(categoryStyle(category('a', '배달')).icon).toBe('bike')
    expect(categoryStyle({ ...category('a', '새 이름'), color: '#D9480F' }).colors[0]).toBe('#d9480f')
    expect(categoryStyle({ ...category('a', '새 이름'), icon: 'cat' }).icon).toBe('cat')
    expect(categoryStyle(undefined).name).toBe('미분류')
  })
})
