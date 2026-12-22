import { addMonths, dateInMonth, isValidMonth, monthOf } from './date'
import { normalizeMerchant } from './merchant'
import type { Transaction } from './transaction'

/** 기획서 7번의 매달 고정 규칙 */
export interface FixedRule {
  id: string
  kind: 'expense' | 'saving'
  name: string
  payment: string
  category: string
  /** 매달 나가는 날 1~31 */
  day: number
  startMonth: string
  /** 마지막으로 나가는 달. 없으면 null */
  endMonth: string | null
  /** 그 달부터의 금액. from 순서 */
  amounts: { from: string; amount: number }[]
  /** 금액이 달라질 수 있음 */
  variable: boolean
  /** 만들지 않는 달 */
  skipped: string[]
}

export function fixedId(ruleId: string, month: string): string {
  return `${ruleId}:${month}`
}

/** 고정으로 들어온 거래의 달. 날짜를 고쳐도 id의 달은 그대로다. */
export function fixedMonthOf(ruleId: string, transactionId: string): string | null {
  const month = transactionId.slice(ruleId.length + 1)
  return transactionId === fixedId(ruleId, month) && isValidMonth(month) ? month : null
}

function entryFor(rule: FixedRule, month: string) {
  return rule.amounts.filter((a) => a.from <= month).pop() ?? rule.amounts[0]!
}

/**
 * 그 달에 넣을 금액. 달라질 수 있는 금액이면 지난번에 실제로 들어간 금액을 쓰되,
 * 그 뒤에 "이번 달부터 계속"으로 바꾼 금액이 있으면 그 금액을 쓴다.
 */
export function fixedAmount(rule: FixedRule, month: string, transactions: readonly Transaction[]): number {
  const entry = entryFor(rule, month)
  if (!rule.variable) return entry.amount

  let last: { month: string; amount: number } | undefined
  for (const t of transactions) {
    const m = fixedMonthOf(rule.id, t.id)
    if (m !== null && m >= entry.from && m < month && (!last || m > last.month)) {
      last = { month: m, amount: t.amount }
    }
  }
  return last?.amount ?? entry.amount
}

/** 그 달 몫. 시작 전, 끝난 뒤, 건너뛴 달이면 null. */
export function fixedCharge(
  rule: FixedRule,
  month: string,
  transactions: readonly Transaction[],
): Transaction | null {
  if (month < rule.startMonth) return null
  if (rule.endMonth !== null && month > rule.endMonth) return null
  if (rule.skipped.includes(month)) return null
  return {
    id: fixedId(rule.id, month),
    date: dateInMonth(month, rule.day),
    amount: fixedAmount(rule, month, transactions),
    payment: rule.payment,
    merchant: rule.name,
    item: '',
    category: rule.kind === 'saving' ? '' : rule.category,
    memo: '',
    kind: rule.kind,
    source: 'fixed',
    needsCheck: rule.variable,
  }
}

/** 시작 달부터 오늘까지 날짜가 된 달들 */
export function dueFixedMonths(rule: FixedRule, today: string): string[] {
  const months: string[] = []
  for (let month = rule.startMonth; month <= monthOf(today); month = addMonths(month, 1)) {
    if (dateInMonth(month, rule.day) <= today) months.push(month)
  }
  return months
}

/**
 * 금액 바꾸기. "once"는 그 달만, "onward"는 그 달부터 계속.
 * 달라지는 금액은 "once"로 고쳐도 다음 달이 그 금액을 따른다(D90).
 */
export function changeFixedAmount(
  rule: FixedRule,
  month: string,
  amount: number,
  scope: 'once' | 'onward',
): FixedRule {
  const earlier = rule.amounts.filter((a) => a.from < month)
  if (scope === 'onward') return { ...rule, amounts: [...earlier, { from: month, amount }] }

  const later = rule.amounts.filter((a) => a.from > month)
  if (rule.variable) return { ...rule, amounts: [...earlier, { from: month, amount }, ...later] }
  const next = addMonths(month, 1)
  // 다음 달부터는 원래 금액으로 돌아간다.
  if (!later.some((a) => a.from === next)) later.unshift({ from: next, amount: entryFor(rule, next).amount })
  return { ...rule, amounts: [...earlier, { from: month, amount }, ...later] }
}

/** 같은 달, 같은 가맹점 지출이 이미 있으면 다음 달부터를 기본으로 고른다. */
export function defaultStartMonth(
  transactions: readonly Transaction[],
  name: string,
  month: string,
  kind: Transaction['kind'] = 'expense',
): string {
  const key = normalizeMerchant(name)
  const recorded = transactions.some(
    (t) => t.kind === kind && monthOf(t.date) === month && normalizeMerchant(t.merchant) === key,
  )
  return recorded ? addMonths(month, 1) : month
}

/** 직접 입력할 때 "이번 달 고정지출로 이미 들어갔어요"를 알릴 거래 */
export function findFixedRecord(
  transactions: readonly Transaction[],
  merchant: string,
  month: string,
): Transaction | undefined {
  const key = normalizeMerchant(merchant)
  return transactions.find(
    (t) => t.source === 'fixed' && monthOf(t.date) === month && normalizeMerchant(t.merchant) === key,
  )
}

export function assertValidFixedRule(rule: FixedRule): void {
  if (!rule.id) throw new Error('고정 규칙 id가 없어요')
  if (!rule.name.trim()) throw new Error('이름이 없어요')
  if (!rule.payment) throw new Error('결제수단이 없어요')
  if (!Number.isInteger(rule.day) || rule.day < 1 || rule.day > 31) throw new Error('나가는 날은 1~31일이에요')
  const months = [rule.startMonth, ...(rule.endMonth === null ? [] : [rule.endMonth]), ...rule.skipped]
  if (![...months, ...rule.amounts.map((a) => a.from)].every(isValidMonth)) throw new Error('달이 올바르지 않아요')
  if (rule.amounts.length === 0 || rule.amounts.some((a) => !Number.isSafeInteger(a.amount) || a.amount < 0)) {
    throw new Error('금액은 0 이상의 원 단위 정수여야 해요')
  }
}
