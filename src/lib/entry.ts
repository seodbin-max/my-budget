// 하나씩 입력(기획서 4-2)의 값 확인과 안내. 화면과 분리된 순수 함수만 둔다.
import { addDays, addMonths, isValidDate, monthOf } from './date'
import { findFixedRecord } from './fixed'
import { roundDate, splitAmount } from './installment'
import { normalizeMerchant } from './merchant'
import type { Category } from './records'
import type { Transaction } from './transaction'

export interface EntryForm {
  kind: Transaction['kind']
  /** 고르지 않았으면 "" */
  payment: string
  /** 고르지 않았거나 숫자가 아니면 null */
  amount: number | null
  /** 저축이면 이름 */
  merchant: string
  date: string
  /** 고르지 않았으면 "" */
  category: string
  /** 1은 일시불 */
  months: number
  startFrom: number
  fixed: boolean
  fixedDay: number
  variable: boolean
  fixedStartMonth: string
}

export type EntryPlan =
  | { type: 'once'; input: Omit<Transaction, 'id'> }
  | {
      type: 'installment'
      input: {
        merchant: string
        payment: string
        category: string
        purchaseDate: string
        total: number
        months: number
        startFrom: number
      }
    }
  | {
      type: 'fixed'
      input: {
        kind: Transaction['kind']
        name: string
        payment: string
        category: string
        day: number
        startMonth: string
        variable: boolean
        amount: number
      }
    }

/** 고르지 않은 지출은 미분류. 저축은 분류가 없다. */
function categoryOf(form: EntryForm, categories: readonly Category[]): string {
  if (form.kind === 'saving') return ''
  return form.category || (categories.find((c) => c.name === '미분류')?.id ?? '')
}

/** 저장할 모양을 만든다. 부족하면 무엇이 비었는지 알려준다. */
export function planEntry(
  form: EntryForm,
  categories: readonly Category[],
): { plan: EntryPlan } | { error: string } {
  const merchant = form.merchant.trim()
  const { kind, payment, amount, date } = form
  const installment = kind === 'expense' && form.months > 1
  const missing = [
    amount === null && '금액',
    !payment && '결제수단',
    !isValidDate(date) && '날짜',
    form.fixed && !merchant && (kind === 'saving' ? '이름' : '가맹점'),
  ].filter((v): v is string => Boolean(v))
  if (amount === null || missing.length) return { error: `비어 있는 칸: ${missing.join(', ')}` }
  if (installment && amount <= 0) return { error: '할부는 금액이 0원보다 커야 해요' }

  const category = categoryOf(form, categories)
  if (form.fixed) {
    return {
      plan: {
        type: 'fixed',
        input: {
          kind,
          name: merchant,
          payment,
          category,
          day: form.fixedDay,
          startMonth: form.fixedStartMonth,
          variable: form.variable,
          amount,
        },
      },
    }
  }
  if (installment) {
    return {
      plan: {
        type: 'installment',
        input: {
          merchant,
          payment,
          category,
          purchaseDate: date,
          total: amount,
          months: form.months,
          startFrom: form.startFrom,
        },
      },
    }
  }
  return {
    plan: {
      type: 'once',
      input: {
        date,
        amount,
        payment,
        merchant,
        item: '',
        category,
        memo: '',
        kind,
        source: 'manual',
        needsCheck: false,
      },
    },
  }
}

/** 할부 미리보기. 매달 금액(나머지를 뺀 값)과 끝나는 달. 금액이 없으면 null. */
export function installmentPreview(total: number | null, months: number, date: string) {
  if (total === null || total <= 0 || months < 2 || !isValidDate(date)) return null
  const amounts = splitAmount(total, months)
  return { monthly: amounts[months - 1]!, endMonth: monthOf(roundDate(date, months)) }
}

/**
 * "몇 회차부터 반영할지"에서 고를 수 있는 가장 큰 회차.
 * 지난 달에 쓴 할부만 고를 수 있고, 그 밖에는 1이다.
 */
export function maxStartFrom(date: string, months: number, today: string): number {
  if (!isValidDate(date) || months < 2) return 1
  let round = 1
  while (round < months && addMonths(monthOf(date), round) <= monthOf(today)) round += 1
  return round
}

/** 저장하기 전에 알려줄 말. 저장은 막지 않는다. */
export function entryNotices(form: EntryForm, transactions: readonly Transaction[]): string[] {
  if (!isValidDate(form.date) || form.fixed) return []
  const merchant = form.merchant.trim()
  if (form.kind === 'expense' && normalizeMerchant(merchant) && findFixedRecord(transactions, merchant, monthOf(form.date))) {
    return ['이번 달 고정지출로 이미 들어갔어요']
  }
  const same = transactions.some((t) => t.kind === form.kind && t.date === form.date && t.amount === form.amount)
  return same ? ['같은 날 같은 금액의 기록이 있어요'] : []
}

/** 최근 90일(오늘 포함)에 많이 쓴 순서. 횟수가 같으면 원래 순서. 0원 이하는 세지 않는다. */
export function sortByRecentUse<T extends { id: string; order: number }>(
  items: readonly T[],
  transactions: readonly Transaction[],
  keyOf: (t: Transaction) => string,
  today: string,
): T[] {
  const since = addDays(today, -89)
  const counts = new Map<string, number>()
  for (const t of transactions) {
    if (t.amount <= 0 || t.date < since || t.date > today) continue
    counts.set(keyOf(t), (counts.get(keyOf(t)) ?? 0) + 1)
  }
  return [...items].sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.order - b.order)
}
