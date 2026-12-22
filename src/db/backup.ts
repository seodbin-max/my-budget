import { createBackup, type Backup } from '@/lib/backup'
import { budgetKey } from '@/lib/budget'
import { DEFAULT_CHECK, DEFAULT_SETTINGS, type Check, type MerchantCategory, type Settings } from '@/lib/records'
import { db } from './db'

/** 저장된 모든 것을 백업 파일 모양으로 읽는다. */
export function exportBackup(now: Date): Promise<Backup> {
  return db.transaction('r', db.tables, async () => {
    const meta = async <T>(key: string, fallback: T) => ((await db.meta.get(key)) as T | undefined) ?? fallback
    return createBackup(
      {
        transactions: await db.transactions.orderBy('date').toArray(),
        installments: await db.installments.toArray(),
        fixedRules: await db.fixedRules.toArray(),
        budgets: await db.budgets.toArray(),
        cards: await db.cards.toArray(),
        categories: await db.categories.toArray(),
        check: await meta<Check>('check', DEFAULT_CHECK),
        settings: await meta<Settings>('settings', DEFAULT_SETTINGS),
        merchantCategory: await meta<MerchantCategory>('merchantCategory', {}),
      },
      now,
    )
  })
}

/** 전체 교체. 한 트랜잭션이라 중간에 실패하면 기존 데이터가 그대로 남는다. parseBackup을 거친 것만 넣는다. */
export async function restoreBackup(backup: Backup): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
    await db.transactions.bulkAdd(backup.transactions)
    await db.installments.bulkAdd(backup.installments)
    await db.fixedRules.bulkAdd(backup.fixedRules)
    await db.budgets.bulkAdd(
      backup.budgets,
      backup.budgets.map((b) => budgetKey(b.month, b.scope, b.category)),
    )
    await db.cards.bulkAdd(backup.cards)
    await db.categories.bulkAdd(backup.categories)
    await db.meta.bulkAdd(
      [backup.check, backup.settings, backup.merchantCategory],
      ['check', 'settings', 'merchantCategory'],
    )
  })
}
