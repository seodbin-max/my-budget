import type { EntryPlan } from '@/lib/entry'
import { addFixedRule, removeFixedRule } from './fixedRules'
import { addInstallment, removeInstallment } from './installments'
import { addTransaction, deleteTransaction } from './transactions'

export interface SavedEntry {
  type: EntryPlan['type']
  id: string
}

export async function saveEntry(plan: EntryPlan, today: string): Promise<SavedEntry> {
  if (plan.type === 'installment') return { type: plan.type, id: (await addInstallment(plan.input, today)).id }
  if (plan.type === 'fixed') return { type: plan.type, id: (await addFixedRule(plan.input, today)).id }
  return { type: plan.type, id: (await addTransaction(plan.input)).id }
}

/** 방금 저장한 것을 통째로 되돌린다. */
export function undoEntry({ type, id }: SavedEntry): Promise<void> {
  if (type === 'installment') return removeInstallment(id)
  if (type === 'fixed') return removeFixedRule(id)
  return deleteTransaction(id)
}
