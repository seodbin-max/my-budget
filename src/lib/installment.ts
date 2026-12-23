import { addMonths, dateInMonth, isValidDate, monthOf } from './date'
import type { PerfOverride, Transaction } from './transaction'

/** 기획서 7번의 할부 */
export interface Installment {
  id: string
  merchant: string
  payment: string
  category: string
  purchaseDate: string
  total: number
  months: number
  /** 회차별 금액. 한 번에 갚았거나 취소하면 없어진 회차만큼 짧아진다. */
  amounts: number[]
  /** 지출에 반영을 시작하는 회차(1부터). 그 전 회차는 낸 것으로만 계산한다. */
  startFrom: number
  status: 'active' | 'paidOff' | 'cancelled'
  /** 카드 실적에 직접 넣거나 뺀 표시. 없으면 카드 규칙을 따른다. */
  perfOverride?: PerfOverride
}

export const MIN_MONTHS = 2
export const MAX_MONTHS = 36

/** 개월 수로 나눈다. 나머지는 1회차에 더한다. */
export function splitAmount(total: number, months: number): number[] {
  if (!Number.isSafeInteger(total) || total <= 0) throw new Error('할부 금액은 0보다 큰 원 단위 정수여야 해요')
  if (!Number.isInteger(months) || months < MIN_MONTHS || months > MAX_MONTHS) {
    throw new Error(`할부는 ${MIN_MONTHS}~${MAX_MONTHS}개월이에요`)
  }
  const remainder = total % months
  const base = (total - remainder) / months
  return Array.from({ length: months }, (_, i) => (i === 0 ? base + remainder : base))
}

/** round회차(1부터)의 날짜. 매달 이용일과 같은 날이고, 없는 날이면 말일. */
export function roundDate(purchaseDate: string, round: number): string {
  return dateInMonth(addMonths(monthOf(purchaseDate), round - 1), Number(purchaseDate.slice(8)))
}

export function roundId(installmentId: string, round: number): string {
  return `${installmentId}:${round}`
}

/** 한 번에 갚은 거래의 id */
export function payoffId(installmentId: string): string {
  return `${installmentId}:payoff`
}

/** 낸 회차인지. 날짜가 오늘까지이거나, 반영을 시작하기 전 회차. */
function isPaid(i: Installment, round: number, today: string): boolean {
  return round < i.startFrom || roundDate(i.purchaseDate, round) <= today
}

/** 낸 회차 수. "4/12회"의 4 */
export function paidRounds(i: Installment, today: string): number {
  return i.amounts.filter((_, index) => isPaid(i, index + 1, today)).length
}

/** 남은 할부금 = 전체 금액 - 날짜가 지난 회차 합계. 갚았거나 취소했으면 0. */
export function remainingAmount(i: Installment, today: string): number {
  if (i.status !== 'active') return 0
  return i.amounts.reduce((rest, amount, index) => rest - (isPaid(i, index + 1, today) ? amount : 0), i.total)
}

/** 지출에 반영하는 회차들 */
export function installmentCharges(i: Installment): Transaction[] {
  return i.amounts.flatMap((amount, index) => {
    const round = index + 1
    if (round < i.startFrom) return []
    return [charge(i, roundId(i.id, round), roundDate(i.purchaseDate, round), amount)]
  })
}

export function charge(i: Installment, id: string, date: string, amount: number): Transaction {
  return {
    id,
    date,
    amount,
    payment: i.payment,
    merchant: i.merchant,
    item: '',
    category: i.category,
    memo: '',
    kind: 'expense',
    source: 'installment',
    needsCheck: false,
  }
}

export function assertValidInstallment(i: Installment): void {
  if (!i.id) throw new Error('할부 id가 없어요')
  if (!i.payment) throw new Error('결제수단이 없어요')
  if (!isValidDate(i.purchaseDate)) throw new Error(`날짜가 올바르지 않아요: ${i.purchaseDate}`)
  if (!Number.isInteger(i.startFrom) || i.startFrom < 1 || i.startFrom > i.months) {
    throw new Error('반영을 시작할 회차가 올바르지 않아요')
  }
  if (i.amounts.some((a) => !Number.isSafeInteger(a) || a < 0)) {
    throw new Error('회차 금액은 0 이상의 원 단위 정수여야 해요')
  }
}
