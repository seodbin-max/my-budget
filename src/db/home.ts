import type { MonthData } from '@/lib/monthly'
import type { Card, Category } from '@/lib/records'
import { db } from './db'
import { fillDue } from './schedule'

export interface HomeData extends MonthData {
  cards: Card[]
  categories: Category[]
}

/** 날짜가 지난 할부·고정을 먼저 넣고, 홈에 필요한 것을 읽는다. */
export function loadHomeData(today: string): Promise<HomeData> {
  const tables = [db.transactions, db.installments, db.fixedRules, db.budgets, db.cards, db.categories]
  return db.transaction('rw', tables, async () => {
    await fillDue(today)
    return {
      transactions: await db.transactions.orderBy('date').toArray(),
      installments: await db.installments.toArray(),
      fixedRules: await db.fixedRules.toArray(),
      budgets: await db.budgets.toArray(),
      cards: await db.cards.toArray(),
      categories: await db.categories.toArray(),
    }
  })
}
