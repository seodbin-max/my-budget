// 홈 화면(기획서 4-1)에 보이는 값과 문장을 계산한다. 화면과 분리된 순수 함수만 둔다.
import { upcomingCharges, type LivingBudget, type MonthData } from './monthly'
import { addDays, addMonths, lastDayOfMonth, monthOf, previousMonth, weekdayOf } from './date'
import type { Card, Category } from './records'
import { categoryTotals, compareWithPreviousMonth } from './summary'
import type { Transaction } from './transaction'

/** "12월". 올해가 아니면 "2025년 12월". */
export function monthLabel(month: string, today: string): string {
  const label = `${Number(month.slice(5))}월`
  return month.slice(0, 4) === today.slice(0, 4) ? label : `${month.slice(0, 4)}년 ${label}`
}

export interface ComparisonLine {
  lead: string
  /** 차이 금액. 같으면 0 */
  difference: number
}

/** 지난달 비교 문장. 비교할 지난달 기록이 없거나 아직 오지 않은 달이면 null. */
export function comparisonLine(
  transactions: readonly Transaction[],
  month: string,
  today: string,
): ComparisonLine | null {
  const comparison = compareWithPreviousMonth(transactions, month, today)
  const before = previousMonth(month)
  if (!comparison || !transactions.some((t) => t.kind === 'expense' && monthOf(t.date) === before)) return null
  const lead = month === monthOf(today) ? '지난달 이맘때' : monthLabel(before, today)
  return { lead, difference: comparison.difference }
}

/** 하루에 쓸 수 있는 돈 = 남은 생활비 / 오늘 포함 남은 날(원 아래 버림). 이번 달이고 남았을 때만. */
export function dailyAllowance(remaining: number, month: string, today: string): number | null {
  if (month !== monthOf(today) || remaining <= 0) return null
  return Math.floor(remaining / (lastDayOfMonth(month) - Number(today.slice(8)) + 1))
}

/** 생활비를 몇 % 썼는지. 버리되, 넘었을 때는 올려서 "초과 100%"가 나오지 않게 한다. 생활비가 0보다 클 때만 부른다. */
export function usedPercent({ living, remaining }: LivingBudget): number {
  const percent = ((living - remaining) * 100) / living
  return remaining < 0 ? Math.ceil(percent) : Math.floor(percent)
}

/** 예산 막대의 세 조각 크기(원). 넘었으면 남은 조각은 0. */
export function barParts({ budget, living, remaining }: LivingBudget) {
  return {
    committed: Math.max(budget - living, 0),
    used: Math.max(living - remaining, 0),
    remaining: Math.max(remaining, 0),
  }
}

export interface WeekDay {
  date: string
  /** 그날 지출. 기록이 없거나 아직 오지 않은 날은 null */
  amount: number | null
}

/** 오늘이 든 주의 일~토 */
export function weekDays(transactions: readonly Transaction[], today: string): WeekDay[] {
  const sunday = addDays(today, -weekdayOf(today))
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(sunday, i)
    const list = transactions.filter((t) => t.kind === 'expense' && t.date === date && date <= today)
    return { date, amount: list.length ? list.reduce((sum, t) => sum + t.amount, 0) : null }
  })
}

export interface CategoryAmount {
  id: string
  category: Category | undefined
  amount: number
}

const isDelivery = (c: Category) => c.name === '배달'

/**
 * "어디에 썼나요": 가장 많이 쓴 분류와, 배달을 맨 앞에 둔 다음 많이 쓴 3개.
 * 쓴 돈이 있는 분류가 없으면 null.
 */
export function categoryHighlights(
  transactions: readonly Transaction[],
  categories: readonly Category[],
  month: string,
  today: string,
): { top: CategoryAmount; tiles: CategoryAmount[] } | null {
  const totals = categoryTotals(transactions, month, today)
  const byId = new Map(categories.map((c) => [c.id, c]))
  const spent = [...totals]
    .map(([id, total]) => ({ id, category: byId.get(id), amount: total.amount }))
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id))
  const top = spent[0]
  if (!top) return null

  const delivery = categories.find(isDelivery)
  if (!delivery) return { top, tiles: spent.slice(0, 4) }
  const first = { id: delivery.id, category: delivery, amount: totals.get(delivery.id)?.amount ?? 0 }
  return { top, tiles: [first, ...spent.filter((c) => c.id !== delivery.id).slice(0, 3)] }
}

export interface NextCharge {
  charge: Transaction
  /** 오늘부터 며칠 뒤 */
  days: number
}

/** 7일 안에 나갈 고정·할부 중 가장 빠른 1건. 달이 넘어가도 찾는다. */
export function nextCharge(data: MonthData, today: string): NextCharge | null {
  const month = monthOf(today)
  const until = addDays(today, 7)
  const charge = [month, addMonths(month, 1)]
    .flatMap((m) => upcomingCharges(data, m, today))
    .find((t) => t.date <= until)
  if (!charge) return null
  const days = (Date.parse(charge.date) - Date.parse(today)) / 86_400_000
  return { charge, days }
}

export function paymentName(payment: string, cards: readonly Card[]): string {
  if (payment === '이체' || payment === '현금') return payment
  return cards.find((c) => c.id === payment)?.name ?? '카드'
}
