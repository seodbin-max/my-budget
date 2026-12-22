import { addMonths, dateInMonth, monthOf, previousMonth } from '@/lib/date'
import {
  assertValidFixedRule,
  changeFixedAmount,
  fixedId,
  fixedMonthOf,
  type FixedRule,
} from '@/lib/fixed'
import { db } from './db'
import { fillDue } from './schedule'

export type NewFixedRule = Pick<FixedRule, 'kind' | 'name' | 'payment' | 'category' | 'day' | 'startMonth' | 'variable'> & {
  amount: number
}

const tables = () => [db.transactions, db.installments, db.fixedRules]

/** 저장하고, 오늘까지 날짜가 된 달을 지출에 넣는다. */
export async function addFixedRule({ amount, ...input }: NewFixedRule, today: string): Promise<FixedRule> {
  const rule: FixedRule = {
    ...input,
    id: crypto.randomUUID(),
    endMonth: null,
    amounts: [{ from: input.startMonth, amount }],
    skipped: [],
  }
  assertValidFixedRule(rule)
  await db.transaction('rw', tables(), async () => {
    await db.fixedRules.add(rule)
    await fillDue(today)
  })
  return rule
}

export function listFixedRules(): Promise<FixedRule[]> {
  return db.fixedRules.toArray()
}

async function change(id: string, apply: (rule: FixedRule) => FixedRule): Promise<FixedRule> {
  const before = await db.fixedRules.get(id)
  if (!before) throw new Error('고정 규칙이 없어요')
  const after = apply(before)
  assertValidFixedRule(after)
  await db.fixedRules.put(after)
  return after
}

/**
 * 금액 바꾸기. 그 달에 이미 들어간 건도 새 금액이 되고 "금액 확인"이 사라진다.
 * 지난 달 기록은 바뀌지 않는다.
 */
export async function setFixedAmount(
  id: string,
  month: string,
  amount: number,
  scope: 'once' | 'onward',
): Promise<FixedRule> {
  return db.transaction('rw', tables(), async () => {
    const rule = await change(id, (r) => changeFixedAmount(r, month, amount, scope))
    await db.transactions.update(fixedId(id, month), { amount, needsCheck: false })
    return rule
  })
}

/** 들어간 금액이 맞다고 확인한다. 규칙은 바꾸지 않아 다음 달은 이 금액을 따른다(D57). */
export async function confirmFixed(id: string, month: string): Promise<void> {
  await db.transactions.update(fixedId(id, month), { needsCheck: false })
}

/** 그 달은 만들지 않는다. 이미 들어갔으면 지운다. */
export async function skipFixedMonth(id: string, month: string): Promise<FixedRule> {
  return db.transaction('rw', tables(), async () => {
    const rule = await change(id, (r) => ({ ...r, skipped: [...new Set([...r.skipped, month])] }))
    await db.transactions.delete(fixedId(id, month))
    return rule
  })
}

/** 오늘부터 더는 나가지 않게 한다. 이미 들어간 건은 남는다. */
export async function endFixedRule(id: string, today: string): Promise<FixedRule> {
  return db.transaction('rw', tables(), async () => {
    await fillDue(today)
    return change(id, (r) => {
      const month = monthOf(today)
      const charged = dateInMonth(month, r.day) <= today
      const last = charged ? month : previousMonth(month)
      // 이미 더 일찍 끝난 규칙은 늘리지 않는다. 시작 전이면 한 번도 나가지 않는다.
      const endMonth = r.endMonth !== null && r.endMonth < last ? r.endMonth : last
      return { ...r, endMonth: endMonth < r.startMonth ? addMonths(r.startMonth, -1) : endMonth }
    })
  })
}

/** 저장한 고정 규칙을 되돌린다. 규칙과 그 규칙으로 들어간 거래가 모두 사라진다. */
export async function removeFixedRule(id: string): Promise<void> {
  await db.transaction('rw', tables(), async () => {
    const ids = await db.transactions.toCollection().primaryKeys()
    await db.transactions.bulkDelete(ids.filter((key) => fixedMonthOf(id, key) !== null))
    await db.fixedRules.delete(id)
  })
}
