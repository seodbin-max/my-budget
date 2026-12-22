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

export async function updateTransaction(id: string, changes: TransactionChanges): Promise<Transaction> {
  return db.transaction('rw', db.transactions, async () => {
    const before = await db.transactions.get(id)
    if (!before) throw new Error('고칠 거래가 없어요')
    const after = { ...before, ...changes, id, source: before.source }
    assertValidTransaction(after)
    await db.transactions.put(after)
    return after
  })
}

export async function deleteTransaction(id: string): Promise<void> {
  await db.transactions.delete(id)
}

export function getTransaction(id: string): Promise<Transaction | undefined> {
  return db.transactions.get(id)
}

export function listTransactions(): Promise<Transaction[]> {
  return db.transactions.orderBy('date').toArray()
}
