import { dueFixedMonths, fixedCharge } from '@/lib/fixed'
import { installmentCharges } from '@/lib/installment'
import type { Transaction } from '@/lib/transaction'
import { db } from './db'

/** transactions, installments, fixedRules를 쓰는 rw 트랜잭션 안에서 부른다. */
export async function fillDue(today: string): Promise<Transaction[]> {
  const transactions = await db.transactions.toArray()
  const ids = new Set(transactions.map((t) => t.id))
  const added: Transaction[] = []
  const add = (t: Transaction) => {
    if (ids.has(t.id)) return
    ids.add(t.id)
    added.push(t)
    transactions.push(t)
  }

  for (const installment of await db.installments.toArray()) {
    for (const t of installmentCharges(installment)) if (t.date <= today) add(t)
  }
  for (const rule of await db.fixedRules.toArray()) {
    // 달 순서로 채워야 "지난번 금액"이 다음 달로 이어진다.
    for (const month of dueFixedMonths(rule, today)) {
      const t = fixedCharge(rule, month, transactions)
      if (t) add(t)
    }
  }
  await db.transactions.bulkAdd(added)
  return added
}

/**
 * 앱을 열 때 부른다. 날짜가 지난 할부 회차와 고정지출 중 빠진 것을 모두 넣는다.
 * 고유 번호가 같으면 넣지 않아 여러 번 불러도 한 번만 들어간다.
 */
export function applyDueCharges(today: string): Promise<Transaction[]> {
  return db.transaction('rw', [db.transactions, db.installments, db.fixedRules], () => fillDue(today))
}
