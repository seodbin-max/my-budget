import { describe, expect, it } from 'vitest'
import { categoryTotals, compareWithPreviousMonth, monthSaving, monthSpending } from './summary'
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

const saving = (date: string, amount: number) => tx(date, amount, { kind: 'saving', category: '' })

describe('월 지출', () => {
  it('이용일이 속한 달의 1일부터 말일까지 더한다', () => {
    const list = [tx('2026-10-31', 1), tx('2026-11-01', 10), tx('2026-11-30', 100), tx('2026-12-01', 1000)]
    expect(monthSpending(list, '2026-11', '2026-12-22')).toEqual({ amount: 110, count: 2 })
  })
  it('같은 달 이름이라도 해가 다르면 섞지 않는다', () => {
    const list = [tx('2026-01-05', 1000), tx('2027-01-05', 2000)]
    expect(monthSpending(list, '2027-01', '2027-01-31').amount).toBe(2000)
  })
  it('오늘까지 날짜가 된 것만 더한다', () => {
    const list = [tx('2026-12-22', 100), tx('2026-12-23', 1000)]
    expect(monthSpending(list, '2026-12', '2026-12-22').amount).toBe(100)
  })
  it('취소는 취소 날짜가 속한 달에서 뺀다', () => {
    const list = [tx('2026-11-30', 50000), tx('2026-12-01', -50000), tx('2026-12-02', 20000)]
    expect(monthSpending(list, '2026-11', '2026-12-22').amount).toBe(50000)
    expect(monthSpending(list, '2026-12', '2026-12-22').amount).toBe(-30000)
  })
  it('횟수는 0보다 큰 건만 센다', () => {
    const list = [tx('2026-12-01', 5000), tx('2026-12-02', 0), tx('2026-12-03', -5000)]
    expect(monthSpending(list, '2026-12', '2026-12-22')).toEqual({ amount: 0, count: 1 })
  })
  it('날짜, 금액, 가맹점이 같아도 따로 더한다', () => {
    const list = [tx('2026-12-01', 4500), tx('2026-12-01', 4500)]
    expect(monthSpending(list, '2026-12', '2026-12-22')).toEqual({ amount: 9000, count: 2 })
  })
  it('기록이 없으면 0', () => {
    expect(monthSpending([], '2026-12', '2026-12-22')).toEqual({ amount: 0, count: 0 })
  })
})

describe('저축 분리', () => {
  const list = [tx('2026-12-01', 10000), saving('2026-12-05', 200000), saving('2026-12-10', -50000)]

  it('저축은 지출에 넣지 않는다', () => {
    expect(monthSpending(list, '2026-12', '2026-12-22').amount).toBe(10000)
    expect([...categoryTotals(list, '2026-12', '2026-12-22').keys()]).toEqual(['food'])
  })
  it('꺼낸 돈은 음수 저축으로 빠진다', () => {
    expect(monthSaving(list, '2026-12', '2026-12-22')).toEqual({ amount: 150000, count: 1 })
  })
  it('지난달 비교에도 저축은 넣지 않는다', () => {
    expect(compareWithPreviousMonth(list, '2026-12', '2026-12-22')?.current).toBe(10000)
  })
})

describe('분류별 합계', () => {
  it('분류마다 더하고, 모두 더하면 월 지출과 같다', () => {
    const list = [
      tx('2026-12-01', 12000, { category: 'delivery' }),
      tx('2026-12-02', 8000, { category: 'delivery' }),
      tx('2026-12-03', 3000),
      tx('2026-12-04', -7000, { category: 'fashion' }),
      tx('2026-11-04', 99000, { category: 'fashion' }),
    ]
    const totals = categoryTotals(list, '2026-12', '2026-12-22')
    expect(totals).toEqual(
      new Map([
        ['delivery', { amount: 20000, count: 2 }],
        ['food', { amount: 3000, count: 1 }],
        ['fashion', { amount: -7000, count: 0 }],
      ]),
    )
    const all = [...totals.values()].reduce((a, t) => a + t.amount, 0)
    expect(all).toBe(monthSpending(list, '2026-12', '2026-12-22').amount)
  })
})

describe('지난달 비교', () => {
  it('이번 달은 1일~오늘과 지난달 1일~같은 날', () => {
    const list = [tx('2026-11-22', 3000), tx('2026-11-23', 90000), tx('2026-12-22', 5000)]
    expect(compareWithPreviousMonth(list, '2026-12', '2026-12-22')).toEqual({
      current: 5000,
      previous: 3000,
      difference: 2000,
    })
  })
  it('지난달에 그 날이 없으면 말일까지', () => {
    const list = [tx('2026-02-28', 7000), tx('2026-03-31', 1000)]
    expect(compareWithPreviousMonth(list, '2026-03', '2026-03-31')?.previous).toBe(7000)
  })
  it('이번 달 말일이 지난달 말일보다 빠르면 같은 날까지만', () => {
    const list = [tx('2026-01-28', 100), tx('2026-01-29', 1000)]
    expect(compareWithPreviousMonth(list, '2026-02', '2026-02-28')?.previous).toBe(100)
  })
  it('1월은 작년 12월과 비교한다', () => {
    const list = [tx('2026-12-01', 4000), tx('2026-12-02', 9000), tx('2027-01-01', 1000)]
    expect(compareWithPreviousMonth(list, '2027-01', '2027-01-01')).toEqual({
      current: 1000,
      previous: 4000,
      difference: -3000,
    })
  })
  it('지난 달을 볼 때는 두 달 모두 전체', () => {
    const list = [tx('2026-10-31', 2000), tx('2026-11-30', 5000)]
    expect(compareWithPreviousMonth(list, '2026-11', '2026-12-01')).toEqual({
      current: 5000,
      previous: 2000,
      difference: 3000,
    })
  })
  it('아직 오지 않은 달은 비교하지 않는다', () => {
    expect(compareWithPreviousMonth([], '2027-01', '2026-12-22')).toBeNull()
  })
})
