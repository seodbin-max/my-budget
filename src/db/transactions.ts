import { fixedMonthOf } from '@/lib/fixed'
import { payoffId, roundId } from '@/lib/installment'
import { assertValidTransaction, type Transaction } from '@/lib/transaction'
import { db } from './db'

/** id는 자동으로 만든 건("규칙번호:YYYY-MM" 등)만 직접 정한다. */
export type NewTransaction = Omit<Transaction, 'id'> & { id?: string }

/** 고칠 수 있는 칸. id와 들어온 경로(source)는 바뀌지 않는다. */
export type TransactionChanges = Partial<Omit<Transaction, 'id' | 'source'>>

/** 저장한다. 같은 id가 이미 있으면 덮어쓰지 않고 실패한다. */
export async function addTransaction(input: NewTransaction): Promise<Transaction> {
  const transaction = { ...input, id: input.id ?? crypto.randomUUID() }
  assertValidTransaction(transaction)
  await db.transactions.add(transaction)
  return transaction
}

/**
 * 고친다. 금액을 고치면 "금액 확인" 표시가 사라지고,
 * 할부 회차의 금액을 고치면 할부의 회차 금액과 전체 금액도 함께 바뀐다.
 */
export async function updateTransaction(id: string, changes: TransactionChanges): Promise<Transaction> {
  return db.transaction('rw', db.transactions, db.installments, async () => {
    const before = await db.transactions.get(id)
    if (!before) throw new Error('고칠 거래가 없어요')
    const after = { ...before, ...changes, id, source: before.source }
    if (changes.amount !== undefined) after.needsCheck = false
    assertValidTransaction(after)
    await db.transactions.put(after)
    if (before.source === 'installment' && after.amount !== before.amount) await syncRound(id, after.amount)
    return after
  })
}

async function syncRound(transactionId: string, amount: number): Promise<void> {
  const installmentId = transactionId.slice(0, transactionId.lastIndexOf(':'))
  if (transactionId === payoffId(installmentId)) return
  const installment = await db.installments.get(installmentId)
  const index = installment?.amounts.findIndex((_, i) => roundId(installmentId, i + 1) === transactionId) ?? -1
  if (!installment || index < 0) return
  const amounts = installment.amounts.map((a, i) => (i === index ? amount : a))
  const total = installment.total - installment.amounts[index]! + amount
  await db.installments.put({ ...installment, amounts, total })
}

/**
 * 지운다. 고정으로 들어온 건을 지우면 그 달은 다시 만들지 않는다.
 * 할부로 들어온 건은 한 건만 지우지 않는다(QUESTIONS.md Q8).
 */
export async function deleteTransaction(id: string): Promise<void> {
  await db.transaction('rw', db.transactions, db.installments, db.fixedRules, async () => {
    const t = await db.transactions.get(id)
    if (!t) return
    if (t.source === 'installment' && (await db.installments.get(id.slice(0, id.lastIndexOf(':'))))) {
      throw new Error('할부로 들어온 건은 한 건만 지울 수 없어요')
    }
    if (t.source === 'fixed') {
      for (const rule of await db.fixedRules.toArray()) {
        const month = fixedMonthOf(rule.id, id)
        if (month) await db.fixedRules.put({ ...rule, skipped: [...new Set([...rule.skipped, month])] })
      }
    }
    await db.transactions.delete(id)
  })
}

export function getTransaction(id: string): Promise<Transaction | undefined> {
  return db.transactions.get(id)
}

export function listTransactions(): Promise<Transaction[]> {
  return db.transactions.orderBy('date').toArray()
}
