import { assertValidBudget, budgetKey, type Budget } from '@/lib/budget'
import { db } from './db'

/** "계속"으로 정하면 그 달의 "이번 달만" 예산은 지운다. 남겨 두면 바꾼 값이 보이지 않는다. */
export async function setBudgets(budgets: readonly Budget[]): Promise<void> {
  budgets.forEach(assertValidBudget)
  await db.transaction('rw', db.budgets, async () => {
    for (const budget of budgets) {
      const { month, scope, category } = budget
      if (scope === 'onward') await db.budgets.delete(budgetKey(month, 'once', category))
      await db.budgets.put(budget, budgetKey(month, scope, category))
    }
  })
}

export async function setBudget(budget: Budget): Promise<void> {
  return setBudgets([budget])
}

export function listBudgets(): Promise<Budget[]> {
  return db.budgets.toArray()
}
