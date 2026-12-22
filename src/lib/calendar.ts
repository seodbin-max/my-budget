// 캘린더(기획서 4-7)와 많이 쓴 날(5-7). 화면과 분리된 순수 함수만 둔다.
import { addDays, lastDayOfMonth, monthOf, weekdayOf } from './date'
import { compactWon } from './money'
import { isCommitted, upcomingCharges, type MonthData } from './monthly'
import type { Transaction } from './transaction'

/** 일요일부터 시작하는 주들. 그 달이 아닌 칸은 null. */
export function calendarWeeks(month: string): (string | null)[][] {
  const blanks = weekdayOf(`${month}-01`)
  const cells: (string | null)[] = Array.from({ length: blanks }, () => null)
  for (let day = 1; day <= lastDayOfMonth(month); day++) cells.push(`${month}-${String(day).padStart(2, '0')}`)
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}

/** 많이 쓴 날에 견주는 금액: 날짜별 지출에서 고정·할부를 뺀 것 */
function variableByDate(transactions: readonly Transaction[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const t of transactions) {
    if (t.kind !== 'expense' || isCommitted(t)) continue
    totals.set(t.date, (totals.get(t.date) ?? 0) + t.amount)
  }
  return totals
}

const WINDOW_DAYS = 90
const MIN_DAYS = 14
const TIMES = 3

export interface HeavyDay {
  /** 보통 하루. 원 아래는 버린다. */
  usual: number
}

function heavyFrom(totals: ReadonlyMap<string, number>, date: string): HeavyDay | null {
  const amount = totals.get(date) ?? 0
  if (amount <= 0) return null
  const since = addDays(date, -WINDOW_DAYS)
  // 비교 금액이 0원 이하인 날은 세지 않는다(D91).
  const days = [...totals]
    .filter(([d, value]) => d >= since && d < date && value > 0)
    .map(([, value]) => value)
    .sort((a, b) => a - b)
  if (days.length < MIN_DAYS) return null
  // 가운데 두 값의 합(홀수면 같은 값 두 번). 나누지 않고 견줘서 소수를 만들지 않는다.
  const doubled = days[Math.floor((days.length - 1) / 2)]! + days[Math.floor(days.length / 2)]!
  return amount * 2 >= doubled * TIMES ? { usual: Math.floor(doubled / 2) } : null
}

/** 그날이 많이 쓴 날이면 보통 하루 금액, 아니면 null. */
export function heavyDay(transactions: readonly Transaction[], date: string): HeavyDay | null {
  return heavyFrom(variableByDate(transactions), date)
}

/** 아직 날짜가 안 된 지출: 고정·할부 예정과, 앞 날짜로 직접 적은 것 */
function plannedInMonth(data: MonthData, month: string, today: string): Transaction[] {
  const written = data.transactions.filter(
    (t) => t.kind === 'expense' && !isCommitted(t) && monthOf(t.date) === month && t.date > today,
  )
  return [...upcomingCharges(data, month, today), ...written]
}

const total = (list: readonly Transaction[]) => (list.length ? list.reduce((sum, t) => sum + t.amount, 0) : null)

export interface CalendarDay {
  date: string
  /** 오늘까지 날짜가 된 그날 지출(고정·할부 포함). 기록이 없으면 null */
  spent: number | null
  saving: number | null
  /** 나갈 예정. 없으면 null */
  planned: number | null
  heavy: HeavyDay | null
  records: Transaction[]
  upcoming: Transaction[]
}

/** 그 달의 날짜별 값 */
export function calendarDays(data: MonthData, month: string, today: string): Map<string, CalendarDay> {
  const past = data.transactions.filter((t) => monthOf(t.date) === month && t.date <= today)
  const planned = plannedInMonth(data, month, today)
  const totals = variableByDate(data.transactions.filter((t) => t.date <= today))
  const days = calendarWeeks(month)
    .flat()
    .filter((date): date is string => date !== null)
  return new Map(
    days.map((date) => {
      const records = [
        ...past.filter((t) => t.date === date),
        // 앞 날짜로 적은 저축은 합계에 넣지 않고 내역에만 보인다.
        ...data.transactions.filter((t) => t.kind === 'saving' && t.date === date && date > today),
      ]
      const upcoming = planned.filter((t) => t.date === date)
      const counted = date <= today ? records : []
      return [
        date,
        {
          date,
          spent: total(counted.filter((t) => t.kind === 'expense')),
          saving: total(counted.filter((t) => t.kind === 'saving')),
          planned: total(upcoming),
          heavy: heavyFrom(totals, date),
          records,
          upcoming,
        },
      ]
    }),
  )
}

/** 달력 칸의 줄임. 폭이 좁아 1000만부터는 쉼표를 빼고, 1억부터는 억으로 쓴다(버림). */
export function cellWon(amount: number): string {
  const size = Math.abs(amount)
  if (size < 100_000_000) return compactWon(amount).replace(/,(?=\d{3}만)/, '')
  return `${amount < 0 ? '-' : ''}${Math.trunc(size / 10_000_000) / 10}억`
}
