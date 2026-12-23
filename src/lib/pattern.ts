// 소비 패턴(기획서 4-8, 5-8). 화면과 분리된 순수 함수만 둔다.
import { calendarWeeks } from './calendar'
import { addDays, addMonths, dateInMonth, lastDayOfMonth, monthOf, previousMonth, weekdayOf } from './date'
import { normalizeMerchant } from './merchant'
import { isCommitted } from './monthly'
import { categoryTotals, monthSpending } from './summary'
import type { Transaction } from './transaction'

/** "고정·할부 빼기"를 켜면 고정·할부로 나간 것을 뺀다. 저축은 아래 계산에서 빠진다. */
export function patternTransactions(transactions: readonly Transaction[], excludeCommitted: boolean): Transaction[] {
  return transactions.filter((t) => t.kind === 'expense' && !(excludeCommitted && isCommitted(t)))
}

/** 그 달에 오늘까지 날짜가 된 지출 기록이 있는지 */
export function hasSpending(transactions: readonly Transaction[], month: string, today: string): boolean {
  return transactions.some((t) => t.kind === 'expense' && monthOf(t.date) === month && t.date <= today)
}

export interface Week {
  /** 1부터 */
  number: number
  from: number
  to: number
  amount: number
  /** 오늘이 든 주 */
  current: boolean
}

/** 일~토 주별 합계. 달의 처음과 끝에서 자르고, 아직 오지 않은 주는 넣지 않는다. */
export function weeklyTotals(transactions: readonly Transaction[], month: string, today: string): Week[] {
  return calendarWeeks(month)
    .map((week) => week.filter((date): date is string => date !== null))
    .filter((dates) => dates[0]! <= today)
    .map((dates, i) => ({
      number: i + 1,
      from: Number(dates[0]!.slice(8)),
      to: Number(dates.at(-1)!.slice(8)),
      amount: transactions
        .filter((t) => t.kind === 'expense' && dates.includes(t.date) && t.date <= today)
        .reduce((sum, t) => sum + t.amount, 0),
      current: dates.includes(today),
    }))
}

/** 가장 많이 쓴 주. 같으면 앞의 주, 쓴 돈이 있는 주가 없으면 null. */
export function topWeek(weeks: readonly Week[]): Week | null {
  return weeks.reduce<Week | null>((top, w) => (w.amount > (top?.amount ?? 0) ? w : top), null)
}

/** 정수 %. 합이 항상 100이 되게 나머지가 큰 순서로 1씩 더한다. amounts는 모두 0보다 커야 한다. */
export function percentages(amounts: readonly number[]): number[] {
  const total = amounts.reduce((sum, a) => sum + a, 0)
  const result = amounts.map((a) => Math.floor((a * 100) / total))
  const left = 100 - result.reduce((sum, p) => sum + p, 0)
  amounts
    .map((a, i) => ({ i, rest: (a * 100) % total }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i)
    .slice(0, amounts.length ? left : 0)
    .forEach(({ i }) => (result[i]! += 1))
  return result
}

export interface Share {
  id: string
  amount: number
  percent: number
}

export interface CategoryShares {
  /** 큰 순서 5개 */
  top: Share[]
  /** 그 밖의 분류. 화면에서는 "나머지 N개"로 묶는다. */
  rest: Share[]
  /** 취소가 더 커서 합계가 0 이하인 분류. 비율에 넣지 않는다. */
  others: { id: string; amount: number }[]
}

const TOP = 5

export function categoryShares(
  transactions: readonly Transaction[],
  month: string,
  today: string,
): CategoryShares {
  const totals = [...categoryTotals(transactions, month, today)]
    .map(([id, total]) => ({ id, amount: total.amount }))
    .sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id))
  const positive = totals.filter((c) => c.amount > 0)
  const percents = percentages(positive.map((c) => c.amount))
  const shares = positive.map((c, i) => ({ ...c, percent: percents[i]! }))
  return { top: shares.slice(0, TOP), rest: shares.slice(TOP), others: totals.filter((c) => c.amount <= 0) }
}

export interface WeekdayAverages {
  /** 일~토 하루 평균. 원 아래는 버린다. */
  averages: number[]
  /** 센 날 수 */
  days: number
  /** 가장 많이 쓰는 요일(0 = 일). 기록이 4주보다 짧거나 쓴 돈이 없으면 null */
  top: number | null
}

const MIN_DAYS = 28

/**
 * 보는 달과 그 앞 두 달의 요일별 하루 평균. 늘 고정·할부를 뺀다.
 * 안 쓴 날도 나누는 날 수에 넣고, 첫 기록 이전과 오늘 뒤는 빼고 센다.
 */
export function weekdayAverages(
  transactions: readonly Transaction[],
  month: string,
  today: string,
): WeekdayAverages {
  const first = transactions.reduce((min, t) => (t.date < min ? t.date : min), '9999-12-31')
  const start = `${addMonths(month, -2)}-01`
  const from = first > start ? first : start
  const end = dateInMonth(month, lastDayOfMonth(month))
  const until = today < end ? today : end

  const sums = Array.from({ length: 7 }, () => 0)
  const counts = Array.from({ length: 7 }, () => 0)
  let days = 0
  for (let date = from; date <= until; date = addDays(date, 1)) {
    counts[weekdayOf(date)]! += 1
    days += 1
  }
  for (const t of patternTransactions(transactions, true)) {
    if (t.date >= from && t.date <= until) sums[weekdayOf(t.date)]! += t.amount
  }
  const averages = sums.map((sum, i) => (counts[i] ? Math.floor(sum / counts[i]!) : 0))
  const max = Math.max(...averages)
  return { averages, days, top: days >= MIN_DAYS && max > 0 ? averages.indexOf(max) : null }
}

export interface Change {
  id: string
  /** 이번 - 지난달 */
  difference: number
}

const MIN_DIFFERENCE = 10_000

/**
 * 지난달과 견줘 가장 많이 늘어난 분류와 줄어든 분류. 차이가 1만원 미만이면 null.
 * 견주는 기간은 5-1과 같다. 지난달 기록이 없거나 아직 오지 않은 달이면 둘 다 null.
 */
export function categoryChanges(
  transactions: readonly Transaction[],
  month: string,
  today: string,
): { up: Change | null; down: Change | null } {
  const before = previousMonth(month)
  const thisMonth = monthOf(today)
  const until = month === thisMonth ? dateInMonth(before, Number(today.slice(8))) : today
  if (month > thisMonth || !hasSpending(transactions, before, today)) return { up: null, down: null }

  const current = categoryTotals(transactions, month, today)
  const previous = categoryTotals(transactions, before, until)
  const changes = [...new Set([...current.keys(), ...previous.keys()])]
    .map((id) => ({ id, difference: (current.get(id)?.amount ?? 0) - (previous.get(id)?.amount ?? 0) }))
    .sort((a, b) => b.difference - a.difference || a.id.localeCompare(b.id))
  const up = changes[0]
  const down = changes.at(-1)
  return {
    up: up && up.difference >= MIN_DIFFERENCE ? up : null,
    down: down && down.difference <= -MIN_DIFFERENCE ? down : null,
  }
}

/** 받침에 따라 "이" 또는 "가". 한글로 끝나지 않으면 "이(가)". */
export function subjectParticle(word: string): string {
  const code = (word.codePointAt(word.length - 1) ?? 0) - 0xac00
  if (code < 0 || code > 11171) return '이(가)'
  return code % 28 ? '이' : '가'
}

// 명세서 이름과 직접 쓰는 이름이 다른 곳(기획서 5-8). 첫 이름으로 보여준다.
const ALIASES = [['배민', '배달의민족', '우아한형제들']]

function merchantGroup(name: string): { key: string; label: string } {
  const key = normalizeMerchant(name)
  const alias = ALIASES.find((names) => names.includes(key))
  return alias ? { key: alias[0]!, label: alias[0]! } : { key, label: name }
}

export interface Place {
  name: string
  /** 금액이 0보다 큰 건수 */
  count: number
  amount: number
  /** 가장 최근 기록의 분류 */
  category: string
}

/** 그 달에 자주 쓴 곳 3곳. 횟수가 같으면 금액이 큰 곳. */
export function frequentPlaces(transactions: readonly Transaction[], month: string, today: string): Place[] {
  const places = new Map<string, Place>()
  const list = transactions
    .filter((t) => t.kind === 'expense' && monthOf(t.date) === month && t.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date))
  for (const t of list) {
    const { key, label } = merchantGroup(t.merchant)
    if (!key) continue
    const place = places.get(key) ?? { name: label, count: 0, amount: 0, category: t.category }
    place.name = label
    place.category = t.category
    place.amount += t.amount
    if (t.amount > 0) place.count += 1
    places.set(key, place)
  }
  return [...places.values()]
    .filter((p) => p.count > 0)
    .sort((a, b) => b.count - a.count || b.amount - a.amount || a.name.localeCompare(b.name))
    .slice(0, 3)
}

/** 그 달 지출. 전환 버튼에 쓴다. */
export function patternSpending(
  transactions: readonly Transaction[],
  month: string,
  today: string,
  excludeCommitted: boolean,
): number {
  return monthSpending(patternTransactions(transactions, excludeCommitted), month, today).amount
}
