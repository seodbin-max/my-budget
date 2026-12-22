import type { MonthData } from '@/lib/monthly'
import { DEFAULT_CATEGORIES } from '@/lib/categoryStyle'
import type { Card, Category } from '@/lib/records'
import { db } from './db'
import { fillDue } from './schedule'

export interface HomeData extends MonthData {
  cards: Card[]
  categories: Category[]
}

/** 날짜가 지난 할부·고정을 먼저 넣고, 홈과 입력 화면에 필요한 것을 읽는다. 분류가 하나도 없으면 기본 분류를 넣는다. */
export function loadHomeData(today: string): Promise<HomeData> {
  const tables = [db.transactions, db.installments, db.fixedRules, db.budgets, db.cards, db.categories]
  return db.transaction('rw', tables, async () => {
    await fillDue(today)
    if ((await db.categories.count()) === 0) await db.categories.bulkAdd([...DEFAULT_CATEGORIES])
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
