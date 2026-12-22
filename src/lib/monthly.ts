import { budgetFor, categoryBudgetSum, type Budget } from './budget'
import { monthOf } from './date'
import { fixedCharge, type FixedRule } from './fixed'
import { installmentCharges, type Installment } from './installment'
import { categoryTotals, monthSpending, type Total } from './summary'
import type { Transaction } from './transaction'

export interface MonthData {
  transactions: readonly Transaction[]
  installments: readonly Installment[]
  fixedRules: readonly FixedRule[]
  budgets: readonly Budget[]
}

/** 고정·할부로 나간(나갈) 돈인지 */
export function isCommitted(t: Transaction): boolean {
  return t.source === 'fixed' || t.source === 'installment'
}

/**
 * 그 달의 고정·할부 중 날짜가 안 된 것. 저장하지 않고 계산해서 "예정"으로 보여준다.
 * 저축은 넣지 않는다.
 */
export function upcomingCharges(data: MonthData, month: string, today: string): Transaction[] {
  const stored = new Set(data.transactions.map((t) => t.id))
  const planned = [
    ...data.installments.flatMap(installmentCharges).filter((t) => monthOf(t.date) === month),
    ...data.fixedRules.flatMap((rule) => fixedCharge(rule, month, data.transactions) ?? []),
  ].filter((t) => !stored.has(t.id))

  return [...data.transactions.filter((t) => isCommitted(t) && monthOf(t.date) === month), ...planned]
    .filter((t) => t.kind === 'expense' && t.date > today)
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** "over"는 생활비를 넘김, "fixedOver"는 생활비가 0 이하라 고정비가 예산보다 많음 */
export type BudgetStatus = 'ok' | 'caution' | 'over' | 'fixedOver'

export interface LivingBudget {
  budget: number
  /** 분류별 예산의 합. 전체 예산만 있던 달은 예산 - 숨만 쉬어도 나가는 돈 */
  living: number
  remaining: number
  status: BudgetStatus
}

export interface MonthNumbers {
  /** 이번 달 지출: 오늘까지 날짜가 된 것 */
  spending: number
  /** 앞으로 나갈 돈 */
  upcoming: number
  /** 숨만 쉬어도 나가는 돈: 그 달 고정·할부 전부 */
  committed: number
  /** 고정·할부가 아닌 지출 */
  variableSpending: number
  /** 예산이 없으면 null */
  livingBudget: LivingBudget | null
}

function status(living: number, used: number): BudgetStatus {
  if (living <= 0) return 'fixedOver'
  if (used > living) return 'over'
  return used * 100 >= living * 80 ? 'caution' : 'ok'
}

export function monthNumbers(data: MonthData, month: string, today: string): MonthNumbers {
  const spending = monthSpending(data.transactions, month, today).amount
  const paid = monthSpending(data.transactions.filter(isCommitted), month, today).amount
  const upcoming = upcomingCharges(data, month, today).reduce((sum, t) => sum + t.amount, 0)
  const committed = paid + upcoming
  const variableSpending = spending - paid
  // 분류별 예산이 있으면 그 합이 생활비이고 전체 예산은 고정·할부를 더한 값이다.
  // 분류별 예산이 없는 달은 전에 정해 둔 전체 예산을 그대로 쓴다.
  const sum = categoryBudgetSum(data.budgets, month)
  const total = budgetFor(data.budgets, month)
  const budget = sum !== null ? sum + committed : total

  let livingBudget: LivingBudget | null = null
  if (budget !== null && !(sum === 0 && committed === 0)) {
    const living = budget - committed
    livingBudget = { budget, living, remaining: living - variableSpending, status: status(living, variableSpending) }
  }
  return { spending, upcoming, committed, variableSpending, livingBudget }
}

/** 분류별 예산과 비교할 지출. 고정·할부를 뺀다. */
export function variableCategoryTotals(
  transactions: readonly Transaction[],
  month: string,
  today: string,
): Map<string, Total> {
  return categoryTotals(
    transactions.filter((t) => !isCommitted(t)),
    month,
    today,
  )
}
