import { describe, expect, it } from 'vitest'
import { budgetFor, type Budget } from './budget'

const b = (month: string, scope: Budget['scope'], amount: number, category: string | null = null): Budget => ({
  month,
  scope,
  amount,
  category,
})

describe('예산 고르기', () => {
  const list = [
    b('2026-10', 'onward', 1000),
    b('2026-12', 'once', 3000),
    b('2027-02', 'onward', 2000),
    b('2026-11', 'onward', 500, 'delivery'),
  ]

  it.each([
    ['2026-09', null],
    ['2026-10', 1000],
    ['2026-11', 1000],
    ['2026-12', 3000],
    ['2027-01', 1000],
    ['2027-02', 2000],
    ['2027-12', 2000],
  ])('%s의 예산', (month, amount) => {
    expect(budgetFor(list, month)).toBe(amount)
  })
  it('분류별 예산은 전체 예산과 섞이지 않는다', () => {
    expect(budgetFor(list, '2026-12', 'delivery')).toBe(500)
    expect(budgetFor(list, '2026-10', 'delivery')).toBeNull()
    expect(budgetFor(list, '2026-12', 'food')).toBeNull()
  })
})
