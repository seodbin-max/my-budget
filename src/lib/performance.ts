// 카드 실적(기획서 5-9). 화면과 분리된 순수 함수만 둔다.
import { addDays, addMonths, dateInMonth, monthOf } from './date'
import { payoffId, roundDate, roundId, type Installment } from './installment'
import { normalizeMerchant } from './merchant'
import { upcomingCharges, type MonthData } from './monthly'
import type { Card } from './records'
import type { PerfOverride, Transaction } from './transaction'

export interface Period {
  start: string
  end: string
}

/** 시작일이 그 달에 없으면 말일에 시작한다. */
export function periodOf(startDay: number, date: string): Period {
  let month = monthOf(date)
  if (date < dateInMonth(month, startDay)) month = addMonths(month, -1)
  return { start: dateInMonth(month, startDay), end: addDays(dateInMonth(addMonths(month, 1), startDay), -1) }
}

export function previousPeriod(startDay: number, period: Period): Period {
  return periodOf(startDay, addDays(period.start, -1))
}

export type ExcludeReason = 'manual' | 'category' | 'installment'

export interface PerfItem {
  /** 목록에서 구분하는 번호 */
  key: string
  /** 결제(또는 회차) 날짜 */
  date: string
  /** 실적 기간을 정하는 날짜. 취소는 원래 결제 날짜 */
  periodDate: string
  amount: number
  merchant: string
  category: string
  /** 할부면 "전액" 또는 "3/12회" */
  note: string
  /** 빠지면 이유, 인정하면 null */
  excluded: ExcludeReason | null
  /** 넣기/빼기를 저장할 곳 */
  target: { type: 'transaction' | 'installment'; id: string }
}

export interface PerfData extends MonthData {
  cards: readonly Card[]
}

/** 카드 규칙만 봤을 때 빠지는 이유 */
function ruleReason(card: Card, category: string, installment: boolean): ExcludeReason | null {
  if (installment && card.installmentMode === 'exclude') return 'installment'
  return card.excludedCategories.includes(category) ? 'category' : null
}

/** 결제마다 정한 "넣기 / 빼기"가 카드 규칙보다 우선한다. */
function reasonOf(rule: ExcludeReason | null, override: PerfOverride | undefined): ExcludeReason | null {
  if (override === 'include') return null
  return override === 'exclude' ? 'manual' : rule
}

/**
 * 할부 한 건의 실적 항목. "전액"은 이용한 날에 전체 금액 하나, 그 밖에는 회차마다 하나.
 * 제외 카드의 할부를 "넣기"로 바꾸면 전액이 된다(D104). 한 번에 갚은 금액은 세지 않는다(D105).
 */
function installmentItems(card: Card, i: Installment): PerfItem[] {
  const excluded = reasonOf(ruleReason(card, i.category, true), i.perfOverride)
  const full = card.installmentMode === 'full' || (card.installmentMode === 'exclude' && i.perfOverride === 'include')
  const item = (key: string, date: string, amount: number, note: string): PerfItem => ({
    key,
    date,
    periodDate: date,
    amount,
    merchant: i.merchant,
    category: i.category,
    note,
    excluded,
    target: { type: 'installment', id: i.id },
  })
  if (full) return [item(i.id, i.purchaseDate, i.total, `${i.months}개월 할부 전액`)]
  return i.amounts.map((amount, index) =>
    item(roundId(i.id, index + 1), roundDate(i.purchaseDate, index + 1), amount, `할부 ${index + 1}/${i.months}회`),
  )
}

/** 그 카드의 오늘까지의 모든 실적 항목 */
export function cardItems(card: Card, data: MonthData, today: string): PerfItem[] {
  const installments = data.installments.filter((i) => i.payment === card.id)
  const fromInstallment = new Set(
    data.installments.flatMap((i) => [payoffId(i.id), ...Array.from({ length: i.months }, (_, n) => roundId(i.id, n + 1))]),
  )
  const own = data.transactions.filter(
    (t) => t.kind === 'expense' && t.payment === card.id && t.date <= today && !fromInstallment.has(t.id),
  )
  const toItem = (t: Transaction): PerfItem => ({
    key: t.id,
    date: t.date,
    periodDate: t.date,
    amount: t.amount,
    merchant: t.merchant,
    category: t.category,
    note: '',
    excluded: reasonOf(ruleReason(card, t.category, false), t.perfOverride),
    target: { type: 'transaction', id: t.id },
  })

  const charges = [
    ...own.filter((t) => t.amount >= 0).map(toItem),
    ...installments.flatMap((i) => installmentItems(card, i)).filter((item) => item.date <= today),
  ]

  // 취소는 같은 가맹점, 같은 금액의 앞선 결제 중 가장 최근 것의 기간에서 뺀다(D103).
  // 그 결제가 실적에서 빠졌으면 취소도 빼지 않는다. 회차는 원래 결제 전체가 아니라 짝으로 삼지 않는다.
  const matched = new Set<string>()
  const originals = charges
    .filter((c) => !c.note.startsWith('할부 '))
    .sort((a, b) => b.date.localeCompare(a.date))
  const cancels = own
    .filter((t) => t.amount < 0)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => {
      const merchant = normalizeMerchant(t.merchant)
      const original = originals.find(
        (o) =>
          merchant !== '' &&
          !matched.has(o.key) &&
          o.amount === -t.amount &&
          o.date <= t.date &&
          normalizeMerchant(o.merchant) === merchant,
      )
      const item = toItem(t)
      if (!original) return item
      matched.add(original.key)
      return { ...item, periodDate: original.date, excluded: reasonOf(original.excluded, t.perfOverride) }
    })

  return [...charges, ...cancels]
}

export interface PeriodResult {
  period: Period
  /** 쓴 금액(빠지는 것 포함) */
  used: number
  /** 인정 금액 */
  counted: number
  /** 빠진 금액 */
  excluded: number
  /** 최근 것부터 */
  items: PerfItem[]
}

export function periodResult(items: readonly PerfItem[], period: Period): PeriodResult {
  const inside = items
    .filter((i) => i.periodDate >= period.start && i.periodDate <= period.end)
    .sort((a, b) => b.date.localeCompare(a.date))
  const used = inside.reduce((sum, i) => sum + i.amount, 0)
  const counted = inside.reduce((sum, i) => sum + (i.excluded ? 0 : i.amount), 0)
  return { period, used, counted, excluded: used - counted, items: inside }
}

export interface GoalStatus {
  /** 아직 못 채운 가장 가까운 단계. 모두 채웠으면 가장 높은 단계 */
  goal: number
  /** 그 단계까지 남은 금액. 모두 채웠으면 0 */
  remaining: number
  /** 막대의 % (0~100). 못 채웠으면 100이 되지 않는다. */
  percent: number
  /** 채운 단계 중 가장 높은 금액. 하나도 못 채웠으면 null */
  reached: number | null
  done: boolean
}

/** 목표가 없으면 null */
export function goalStatus(counted: number, goals: readonly number[]): GoalStatus | null {
  if (goals.length === 0) return null
  const sorted = [...goals].sort((a, b) => a - b)
  const next = sorted.find((g) => counted < g)
  const reached = sorted.filter((g) => g <= counted).pop() ?? null
  if (next === undefined) return { goal: sorted[sorted.length - 1]!, remaining: 0, percent: 100, reached, done: true }
  const percent = Math.min(99, Math.max(0, Math.round((counted * 100) / next)))
  return { goal: next, remaining: next - counted, percent, reached, done: false }
}

/** 이번 기간에 아직 날짜가 안 된 고정지출 중 실적에 들어갈 금액("나가면 채워져요") */
export function pendingFixed(card: Card, data: MonthData, period: Period, today: string): number {
  const months = [...new Set([monthOf(period.start), monthOf(period.end)])]
  return months
    .flatMap((m) => upcomingCharges(data, m, today))
    .filter(
      (t) =>
        t.source === 'fixed' &&
        t.payment === card.id &&
        t.date >= period.start &&
        t.date <= period.end &&
        !reasonOf(ruleReason(card, t.category, false), t.perfOverride),
    )
    .reduce((sum, t) => sum + t.amount, 0)
}

export interface CardPerformance {
  card: Card
  current: PeriodResult
  status: GoalStatus | null
  /** 지난 기간. 기록이 없으면 null */
  previous: (PeriodResult & { status: GoalStatus | null }) | null
  pending: number
  /** 오늘 뒤로 남은 날. 마지막 날이면 0 */
  daysLeft: number
}

export function cardPerformance(card: Card, data: MonthData, today: string): CardPerformance {
  const items = cardItems(card, data, today)
  const period = periodOf(card.periodStartDay, today)
  const current = periodResult(items, period)
  const before = periodResult(items, previousPeriod(card.periodStartDay, period))
  return {
    card,
    current,
    status: goalStatus(current.counted, card.goals),
    previous: before.items.length ? { ...before, status: goalStatus(before.counted, card.goals) } : null,
    pending: pendingFixed(card, data, period, today),
    daysLeft: (Date.parse(period.end) - Date.parse(today)) / 86_400_000,
  }
}

/** 지금 쓰는 카드의 실적. 카드 순서대로. */
export function activePerformances(data: PerfData, today: string): CardPerformance[] {
  return data.cards
    .filter((c) => c.active)
    .sort((a, b) => a.order - b.order)
    .map((card) => cardPerformance(card, data, today))
}

/** "넣기 / 빼기"를 눌렀을 때 저장할 값. 카드 규칙과 같아지면 표시를 지운다. */
export function overrideFor(
  card: Card,
  item: Pick<PerfItem, 'category' | 'target'>,
  include: boolean,
): PerfOverride {
  const rule = ruleReason(card, item.category, item.target.type === 'installment')
  if (include) return rule ? 'include' : null
  return rule ? null : 'exclude'
}
