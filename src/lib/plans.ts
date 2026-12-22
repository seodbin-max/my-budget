// 할부·고정 화면(기획서 4-4)에 보이는 값을 계산한다. 화면과 분리된 순수 함수만 둔다.
import { addMonths, monthOf } from './date'
import { fixedCharge, fixedId, type FixedRule } from './fixed'
import { paidRounds, remainingAmount, roundDate, type Installment } from './installment'
import { isCommitted, upcomingCharges, type MonthData } from './monthly'
import type { Transaction } from './transaction'

/** paid 나갔어요, planned 예정, check 금액 확인, skipped 이번 달 건너뜀, later 다음 달 이후 시작 */
export type FixedStatus = 'paid' | 'planned' | 'check' | 'skipped' | 'later'

export interface FixedRow {
  key: string
  /** 규칙 없이 기록만 있으면(옮겨 온 내역 등) 없다 */
  rule?: FixedRule
  name: string
  date: string
  payment: string
  category: string
  amount: number
  /** 금액이 달라질 수 있는 예정 금액 */
  estimated: boolean
  status: FixedStatus
}

/** 그 달부터 처음 나가는 달과 그 몫. 끝났으면 null. 금액 바꾸기와 건너뛰기의 대상이다. */
export function nextFixedCharge(
  rule: FixedRule,
  month: string,
  transactions: readonly Transaction[],
): Transaction | null {
  const from = rule.startMonth > month ? rule.startMonth : month
  // 건너뛴 달은 넘어간다.
  for (let i = 0; i <= rule.skipped.length; i++) {
    const charge = fixedCharge(rule, addMonths(from, i), transactions)
    if (charge) return charge
  }
  return null
}

function status(t: Transaction, today: string): FixedStatus {
  if (t.date > today) return 'planned'
  return t.needsCheck ? 'check' : 'paid'
}

function row(t: Transaction, today: string, rule?: FixedRule): FixedRow {
  return {
    key: t.id,
    rule,
    name: rule?.name ?? t.merchant,
    date: t.date,
    payment: t.payment,
    category: t.category,
    amount: t.amount,
    estimated: t.needsCheck && t.date > today,
    status: status(t, today),
  }
}

/** 이번 달의 고정·할부: 들어간 것과 예정. 저축은 고정 저축만 넣는다. */
function monthCharges(data: MonthData, today: string): Transaction[] {
  const month = monthOf(today)
  const paid = data.transactions.filter((t) => isCommitted(t) && monthOf(t.date) === month && t.date <= today)
  return [...paid, ...upcomingCharges(data, month, today)]
}

/** 이번 달 고정 목록. 날짜순. 지출과 저축을 나눈다. */
export function fixedRows(data: MonthData, today: string): { expense: FixedRow[]; saving: FixedRow[] } {
  const month = monthOf(today)
  const stored = new Set(data.transactions.map((t) => t.id))
  const charges = [
    ...monthCharges(data, today).filter((t) => t.source === 'fixed' && t.kind === 'expense'),
    // upcomingCharges는 저축 예정을 넣지 않는다.
    ...data.transactions.filter((t) => t.source === 'fixed' && t.kind === 'saving' && monthOf(t.date) === month),
    ...data.fixedRules.flatMap((rule) => {
      if (rule.kind !== 'saving' || stored.has(fixedId(rule.id, month))) return []
      const t = fixedCharge(rule, month, data.transactions)
      return t && t.date > today ? [t] : []
    }),
  ]
  const ruleOf = (t: Transaction) => data.fixedRules.find((r) => t.id.startsWith(`${r.id}:`))
  const rows = charges.map((t) => ({ kind: t.kind, ...row(t, today, ruleOf(t)) }))

  // 이번 달 몫이 없어도 앞으로 나갈 규칙은 눌러서 고칠 수 있어야 한다.
  for (const rule of data.fixedRules) {
    if (charges.some((t) => t.id.startsWith(`${rule.id}:`))) continue
    const next = nextFixedCharge(rule, month, data.transactions)
    if (!next) continue
    const state: FixedStatus = rule.skipped.includes(month) ? 'skipped' : 'later'
    rows.push({ kind: rule.kind, ...row(next, today, rule), estimated: rule.variable, status: state })
  }

  rows.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'ko'))
  return {
    expense: rows.filter((r) => r.kind === 'expense'),
    saving: rows.filter((r) => r.kind === 'saving'),
  }
}

export type InstallmentState = 'active' | 'done' | 'paidOff' | 'cancelled'

export interface InstallmentRow {
  installment: Installment
  state: InstallmentState
  startMonth: string
  endMonth: string
  /** 낸 회차 */
  paid: number
  remaining: number
  /** 이번 달에 고정·할부로 셈하는 금액. 한 번에 갚은 건 포함 */
  thisMonth: number
  /** 이번 달 몫이 아직 날짜가 안 됨 */
  planned: boolean
  /** 남은 돈도 이번 달 몫도 없어 접어 두는 것 */
  closed: boolean
}

export function installmentRow(data: MonthData, installment: Installment, today: string): InstallmentRow {
  const remaining = remainingAmount(installment, today)
  const charges = monthCharges(data, today).filter(
    (t) => t.source === 'installment' && t.id.startsWith(`${installment.id}:`),
  )
  const thisMonth = charges.reduce((sum, t) => sum + t.amount, 0)
  return {
    installment,
    state: installment.status === 'active' ? (remaining > 0 ? 'active' : 'done') : installment.status,
    startMonth: monthOf(installment.purchaseDate),
    endMonth: addMonths(monthOf(installment.purchaseDate), installment.months - 1),
    paid: paidRounds(installment, today),
    remaining,
    thisMonth,
    planned: charges.some((t) => t.date > today),
    closed: remaining === 0 && thisMonth === 0,
  }
}

/** 최근에 산 것부터 */
export function installmentRows(data: MonthData, today: string): InstallmentRow[] {
  return [...data.installments]
    .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate) || a.merchant.localeCompare(b.merchant, 'ko'))
    .map((i) => installmentRow(data, i, today))
}

export interface Round {
  round: number
  date: string
  amount: number
  /** before는 앱에 넣기 전에 낸 회차(지출에 없음) */
  status: 'before' | 'paid' | 'planned'
}

export function rounds(installment: Installment, today: string): Round[] {
  return installment.amounts.map((amount, index) => {
    const round = index + 1
    const date = roundDate(installment.purchaseDate, round)
    const status = round < installment.startFrom ? 'before' : date <= today ? 'paid' : 'planned'
    return { round, date, amount, status }
  })
}

/** 한 번에 갚는 날짜로 고를 수 있는 가장 이른 날. 이미 지출에 들어간 회차보다 앞이면 안 된다. */
export function payOffMinDate(installment: Installment, today: string): string {
  const paid = paidRounds(installment, today)
  return paid >= installment.startFrom ? roundDate(installment.purchaseDate, paid) : installment.purchaseDate
}
