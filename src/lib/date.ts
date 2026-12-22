// 날짜는 한국 시간 기준 "YYYY-MM-DD", 달은 "YYYY-MM" 문자열이다. 문자열 그대로 앞뒤를 비교할 수 있다.

const seoul = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** 그 순간의 한국 날짜. 기기의 시간대와 상관없다. */
export function toKoreaDate(now: Date): string {
  const parts = seoul.formatToParts(now)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)!.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function monthOf(date: string): string {
  return date.slice(0, 7)
}

export function previousMonth(month: string): string {
  const [year, m] = month.split('-').map(Number) as [number, number]
  return m === 1 ? `${year - 1}-12` : `${year}-${String(m - 1).padStart(2, '0')}`
}

/** month에서 count달 뒤(음수면 앞) */
export function addMonths(month: string, count: number): string {
  const [year, m] = month.split('-').map(Number) as [number, number]
  const total = year * 12 + (m - 1) + count
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

export function isValidMonth(month: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
}

export function lastDayOfMonth(month: string): number {
  const [year, m] = month.split('-').map(Number) as [number, number]
  // 달력 계산만 한다. 시간대 변환이 아니다.
  return new Date(Date.UTC(year, m, 0)).getUTCDate()
}

/** 그 달의 day일. 그 달에 없는 날이면 말일. */
export function dateInMonth(month: string, day: number): string {
  return `${month}-${String(Math.min(day, lastDayOfMonth(month))).padStart(2, '0')}`
}

/** date에서 count일 뒤(음수면 앞) */
export function addDays(date: string, count: number): string {
  // 달력 계산만 한다. 시간대 변환이 아니다.
  return new Date(Date.parse(`${date}T00:00:00Z`) + count * 86_400_000).toISOString().slice(0, 10)
}

/** 0 = 일요일 */
export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay()
}

/** 형식이 맞고 달력에 있는 날짜인지 */
export function isValidDate(date: string): boolean {
  if (!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(date)) return false
  const day = Number(date.slice(8))
  return day >= 1 && day <= lastDayOfMonth(monthOf(date))
}
