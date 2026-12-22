import { dateInMonth, monthOf, previousMonth } from './date'
import type { Transaction } from './transaction'

export interface Total {
  amount: number
  /** 금액이 0보다 큰 건수 */
  count: number
}

function sum(transactions: readonly Transaction[]): Total {
  let amount = 0
  let count = 0
  for (const t of transactions) {
    amount += t.amount
    if (t.amount > 0) count += 1
  }
  return { amount, count }
}

/** 그 달 거래 중 오늘까지 날짜가 된 것 */
function inMonth(
  transactions: readonly Transaction[],
  kind: Transaction['kind'],
  month: string,
  today: string,
): Transaction[] {
  return transactions.filter((t) => t.kind === kind && monthOf(t.date) === month && t.date <= today)
}

/** 그 달 지출. 저축은 넣지 않는다. */
export function monthSpending(transactions: readonly Transaction[], month: string, today: string): Total {
  return sum(inMonth(transactions, 'expense', month, today))
}

/** 그 달 저축. 꺼낸 돈(음수)은 뺀다. */
export function monthSaving(transactions: readonly Transaction[], month: string, today: string): Total {
  return sum(inMonth(transactions, 'saving', month, today))
}

/** 그 달 지출을 분류 id별로 나눈다. 모두 더하면 그 달 지출과 같다. */
export function categoryTotals(
  transactions: readonly Transaction[],
  month: string,
  today: string,
): Map<string, Total> {
  const groups = new Map<string, Transaction[]>()
  for (const t of inMonth(transactions, 'expense', month, today)) {
    const group = groups.get(t.category)
    if (group) group.push(t)
    else groups.set(t.category, [t])
  }
  return new Map([...groups].map(([category, list]) => [category, sum(list)]))
}

export interface Comparison {
  current: number
  previous: number
  /** current - previous. 양수면 더 썼다. */
  difference: number
}

/**
 * 지난달과 비교. 이번 달은 1일~오늘과 지난달 같은 날까지(없는 날이면 말일),
 * 지난 달을 볼 때는 그 달 전체와 그 전달 전체. 아직 오지 않은 달은 비교하지 않는다(null).
 */
export function compareWithPreviousMonth(
  transactions: readonly Transaction[],
  month: string,
  today: string,
): Comparison | null {
  const thisMonth = monthOf(today)
  if (month > thisMonth) return null

  const before = previousMonth(month)
  const until = month === thisMonth ? dateInMonth(before, Number(today.slice(8))) : today
  const current = monthSpending(transactions, month, today).amount
  const previous = monthSpending(transactions, before, until).amount
  return { current, previous, difference: current - previous }
}
