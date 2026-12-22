import { describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES } from './categoryStyle'
import {
  entryNotices,
  installmentPreview,
  maxStartFrom,
  planEntry,
  sortByRecentUse,
  type EntryForm,
} from './entry'
import type { Transaction } from './transaction'

// 모두 지어낸 데이터
const today = '2026-12-22'
const form: EntryForm = {
  kind: 'expense',
  payment: '현금',
  amount: 6500,
  merchant: ' 가게 ',
  date: today,
  category: '',
  months: 1,
  startFrom: 1,
  fixed: false,
  fixedDay: 22,
  variable: false,
  fixedStartMonth: '2026-12',
}
const row = (over: Partial<Transaction> = {}): Transaction => ({
  id: 'a',
  date: today,
  amount: 6500,
  payment: '현금',
  merchant: '가게',
  item: '',
  category: 'etc',
  memo: '',
  kind: 'expense',
  source: 'manual',
  needsCheck: false,
  ...over,
})
const unsorted = DEFAULT_CATEGORIES.find((c) => c.name === '미분류')!.id

describe('planEntry', () => {
  it('일시불은 거래 1건, 분류를 고르지 않으면 미분류', () => {
    expect(planEntry(form, DEFAULT_CATEGORIES)).toMatchObject({
      plan: { type: 'once', input: { merchant: '가게', category: unsorted, source: 'manual' } },
    })
  })

  it('저축은 분류와 할부를 쓰지 않는다', () => {
    expect(planEntry({ ...form, kind: 'saving', category: 'etc', months: 3 }, DEFAULT_CATEGORIES)).toMatchObject({
      plan: { type: 'once', input: { kind: 'saving', category: '' } },
    })
  })

  it('비어 있는 칸을 알려준다', () => {
    expect(planEntry({ ...form, amount: null, payment: '', date: '' }, [])).toEqual({
      error: '비어 있는 칸: 금액, 결제수단, 날짜',
    })
    expect(planEntry({ ...form, fixed: true, merchant: ' ' }, [])).toEqual({ error: '비어 있는 칸: 가맹점' })
  })

  it('0원은 저장하지만 0원 할부는 막는다', () => {
    expect(planEntry({ ...form, amount: 0 }, [])).toHaveProperty('plan')
    expect(planEntry({ ...form, amount: 0, months: 3 }, [])).toHaveProperty('error')
  })

  it('할부와 고정', () => {
    expect(planEntry({ ...form, amount: 100000, months: 3 }, [])).toMatchObject({
      plan: { type: 'installment', input: { total: 100000, months: 3, purchaseDate: today } },
    })
    expect(planEntry({ ...form, fixed: true, fixedDay: 5, variable: true }, [])).toMatchObject({
      plan: { type: 'fixed', input: { name: '가게', day: 5, startMonth: '2026-12', variable: true, amount: 6500 } },
    })
  })
})

describe('installmentPreview, maxStartFrom', () => {
  it('매달 금액과 끝나는 달', () => {
    expect(installmentPreview(100000, 3, today)).toEqual({ monthly: 33333, endMonth: '2027-02' })
    expect(installmentPreview(null, 3, today)).toBeNull()
  })

  it('지난 달에 쓴 할부만 반영 시작 회차를 고른다', () => {
    expect(maxStartFrom(today, 12, today)).toBe(1)
    expect(maxStartFrom('2026-09-30', 12, today)).toBe(4)
    expect(maxStartFrom('2025-01-01', 3, today)).toBe(3)
  })
})

describe('entryNotices', () => {
  it('고정으로 이미 들어간 가맹점', () => {
    const fixed = row({ source: 'fixed', amount: 1, merchant: '(주) 가게' })
    expect(entryNotices(form, [fixed])).toEqual(['이번 달 고정지출로 이미 들어갔어요'])
  })

  it('같은 날 같은 금액', () => {
    expect(entryNotices(form, [row({ merchant: '다른 곳' })])).toEqual(['같은 날 같은 금액의 기록이 있어요'])
    expect(entryNotices(form, [row({ date: '2026-12-21' })])).toEqual([])
    expect(entryNotices(form, [row({ kind: 'saving' })])).toEqual([])
  })
})

describe('sortByRecentUse', () => {
  it('90일 안에서 많이 쓴 순서, 같으면 원래 순서', () => {
    const items = ['a', 'b', 'c'].map((id, order) => ({ id, order }))
    const list = [
      row({ payment: 'c' }),
      row({ payment: 'a', date: '2026-09-23' }), // 90일 밖
      row({ payment: 'a', date: '2026-12-23' }), // 아직 안 온 날
    ]
    expect(sortByRecentUse(items, list, (t) => t.payment, today).map((i) => i.id)).toEqual(['c', 'a', 'b'])
  })
})
