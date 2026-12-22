import { describe, expect, it } from 'vitest'
import {
  installmentCharges,
  paidRounds,
  remainingAmount,
  roundDate,
  splitAmount,
  type Installment,
} from './installment'

// 지어낸 데이터
const base: Installment = {
  id: 'i1',
  merchant: '가게',
  payment: '현금',
  category: 'etc',
  purchaseDate: '2026-12-22',
  total: 100000,
  months: 3,
  amounts: [33334, 33333, 33333],
  startFrom: 1,
  status: 'active',
}

describe('회차 금액', () => {
  it('나머지 1원은 1회차에 더한다', () => {
    expect(splitAmount(100000, 3)).toEqual([33334, 33333, 33333])
  })
  it('나누어떨어지면 모두 같다', () => {
    expect(splitAmount(120000, 12)).toEqual(Array(12).fill(10000))
  })
  it('회차 합계는 전체 금액과 같다', () => {
    for (let months = 2; months <= 36; months++) {
      expect(splitAmount(999999, months).reduce((a, b) => a + b)).toBe(999999)
    }
  })
  it.each([
    [100000, 1],
    [100000, 37],
    [100000, 2.5],
    [0, 3],
    [-100, 3],
    [100.5, 3],
  ])('%d원 %d개월은 만들 수 없다', (total, months) => {
    expect(() => splitAmount(total, months)).toThrow()
  })
})

describe('회차 날짜', () => {
  it('1회차는 이용한 달, 다음은 매달 같은 날이고 해를 넘긴다', () => {
    expect([1, 2, 3].map((r) => roundDate('2026-12-22', r))).toEqual(['2026-12-22', '2027-01-22', '2027-02-22'])
  })
  it('없는 날은 말일이고 그다음 달은 다시 원래 날', () => {
    expect([1, 2, 3, 4].map((r) => roundDate('2027-01-31', r))).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
    ])
  })
})

describe('남은 할부금', () => {
  it('날짜가 된 회차를 뺀다', () => {
    expect(remainingAmount(base, '2026-12-21')).toBe(100000)
    expect(remainingAmount(base, '2026-12-22')).toBe(66666)
    expect(remainingAmount(base, '2027-02-22')).toBe(0)
    expect(paidRounds(base, '2027-01-22')).toBe(2)
  })
  it('갚았거나 취소했으면 0', () => {
    expect(remainingAmount({ ...base, status: 'paidOff' }, '2026-12-22')).toBe(0)
    expect(remainingAmount({ ...base, status: 'cancelled' }, '2026-12-22')).toBe(0)
  })
})

describe('중간 회차부터 반영', () => {
  const ongoing: Installment = { ...base, purchaseDate: '2026-10-25', startFrom: 3 }

  it('앞 회차는 지출에 넣지 않는다', () => {
    expect(installmentCharges(ongoing).map((t) => [t.id, t.date, t.amount])).toEqual([['i1:3', '2026-12-25', 33333]])
  })
  it('앞 회차는 낸 것으로 계산한다', () => {
    expect(remainingAmount(ongoing, '2026-12-22')).toBe(33333)
    expect(paidRounds(ongoing, '2026-12-22')).toBe(2)
  })
})
