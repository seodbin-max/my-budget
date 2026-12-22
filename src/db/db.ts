import Dexie, { type EntityTable } from 'dexie'
import type { Transaction } from '@/lib/transaction'

export const db = new Dexie('budget') as Dexie & {
  transactions: EntityTable<Transaction, 'id'>
}
db.version(1).stores({ transactions: 'id, date' })
