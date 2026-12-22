// 예산 바꾸기 화면(기획서 4-5)에 보이는 값. 화면과 분리된 순수 함수만 둔다.
import { budgetFor } from './budget'
import { monthOf, previousMonth } from './date'
import { monthNumbers, upcomingCharges, type MonthData } from './monthly'
import { monthSpending } from './summary'

/** 숨만 쉬어도 나가는 돈을 고정과 할부로 나눈다. 예정된 것도 넣는다. */
export function committedParts(data: MonthData, month: string, today: string): { fixed: number; installment: number } {
  const charges = [
    ...data.transactions.filter((t) => t.kind === 'expense' && monthOf(t.date) === month && t.date <= today),
    ...upcomingCharges(data, month, today),
  ]
  const total = (source: 'fixed' | 'installment') =>
    charges.reduce((sum, t) => (t.source === source ? sum + t.amount : sum), 0)
  return { fixed: total('fixed'), installment: total('installment') }
}

/** 지난달 예산(없으면 null)과 쓴 돈(기록이 없으면 null). 둘 다 없으면 null. */
export function previousMonthSummary(data: MonthData, month: string, today: string) {
  const before = previousMonth(month)
  const budget = budgetFor(data.budgets, before)
  const recorded = data.transactions.some((t) => t.kind === 'expense' && monthOf(t.date) === before && t.date <= today)
  const spent = recorded ? monthSpending(data.transactions, before, today).amount : null
  return budget === null && spent === null ? null : { month: before, budget, spent }
}

export interface MonthResult {
  month: string
  /** 예산에서 남은 돈. 음수면 넘은 돈 */
  remaining: number
}

/**
 * 월별 결과: 예산이 있는 달마다 남은 돈. 최근 달이 먼저.
 * 지난 달은 지출 기록이 있는 달만, 이번 달은 홈과 같이 예정된 고정·할부까지 뺀다.
 */
export function monthResults(data: MonthData, today: string): MonthResult[] {
  const current = monthOf(today)
  const months = new Set([current])
  for (const t of data.transactions) {
    if (t.kind === 'expense' && monthOf(t.date) < current) months.add(monthOf(t.date))
  }
  return [...months]
    .sort((a, b) => b.localeCompare(a))
    .flatMap((month) => {
      const { livingBudget } = monthNumbers(data, month, today)
      return livingBudget ? [{ month, remaining: livingBudget.remaining }] : []
    })
}
