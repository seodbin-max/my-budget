import { isValidMonth } from './date'

/** 기획서 7번의 예산 */
export interface Budget {
  month: string
  /** 그 달만 / 그 달부터 계속 */
  scope: 'once' | 'onward'
  /** 분류 id. 전체 예산은 null */
  category: string | null
  amount: number
}

export function budgetKey(month: string, scope: Budget['scope'], category: string | null): string {
  return `${month}:${scope}:${category ?? ''}`
}

/** 그 달만의 예산 → 그 달까지 "계속"으로 정한 가장 최근 예산 → 없음(null) */
export function budgetFor(budgets: readonly Budget[], month: string, category: string | null = null): number | null {
  let onward: Budget | undefined
  for (const b of budgets) {
    if (b.category !== category) continue
    if (b.scope === 'once') {
      if (b.month === month) return b.amount
    } else if (b.month <= month && (!onward || b.month > onward.month)) {
      onward = b
    }
  }
  return onward?.amount ?? null
}

/** 그 달에 적용되는 분류별 예산의 합. 이것이 생활비다. 분류별 예산이 하나도 없으면 null */
export function categoryBudgetSum(budgets: readonly Budget[], month: string): number | null {
  const ids = new Set(budgets.flatMap((b) => (b.category === null ? [] : [b.category])))
  let sum: number | null = null
  for (const id of ids) {
    const amount = budgetFor(budgets, month, id)
    if (amount !== null) sum = (sum ?? 0) + amount
  }
  return sum
}

export function assertValidBudget(b: Budget): void {
  if (!isValidMonth(b.month)) throw new Error(`달이 올바르지 않아요: ${b.month}`)
  if (!Number.isSafeInteger(b.amount) || b.amount < 0) throw new Error('예산은 0 이상의 원 단위 정수여야 해요')
}
