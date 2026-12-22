import Dexie, { type EntityTable } from 'dexie'
import type { Budget } from '@/lib/budget'
import type { FixedRule } from '@/lib/fixed'
import type { Installment } from '@/lib/installment'
import type { Card, Category, Check, MerchantCategory, Settings } from '@/lib/records'
import type { Transaction } from '@/lib/transaction'
import type { Table } from 'dexie'

export const db = new Dexie('budget') as Dexie & {
  transactions: EntityTable<Transaction, 'id'>
  installments: EntityTable<Installment, 'id'>
  fixedRules: EntityTable<FixedRule, 'id'>
  budgets: Table<Budget, string>
  cards: EntityTable<Card, 'id'>
  categories: EntityTable<Category, 'id'>
  /** 하나뿐인 값: "check", "settings", "merchantCategory" */
  meta: Table<Check | Settings | MerchantCategory, string>
}
db.version(1).stores({ transactions: 'id, date' })
// 예산은 기획서 7번 모양 그대로 두고, 키(달:범위:분류)는 저장할 때 따로 준다.
db.version(2).stores({ installments: 'id', fixedRules: 'id', budgets: '' })
db.version(3).stores({ cards: 'id', categories: 'id', meta: '' })
