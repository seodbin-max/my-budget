import { isValidDate } from './date'

/** 기획서 7번의 거래 */
export interface Transaction {
  id: string
  date: string
  /** 원 단위 정수. 취소·환불, 저축에서 꺼낸 돈은 음수 */
  amount: number
  /** 카드 id | "이체" | "현금" */
  payment: string
  merchant: string
  item: string
  /** 분류 id. 저축은 분류가 없어 "" */
  category: string
  memo: string
  kind: 'expense' | 'saving'
  source: 'import' | 'manual' | 'fixed' | 'installment'
  needsCheck: boolean
  /** 카드 실적에 직접 넣거나 뺀 표시. 없으면 카드 규칙을 따른다. */
  perfOverride?: PerfOverride
}

export type PerfOverride = 'include' | 'exclude' | null

/** 저장할 수 없는 값이 있으면 오류를 던진다. */
export function assertValidTransaction(t: Transaction): void {
  if (!t.id) throw new Error('거래 id가 없어요')
  if (!isValidDate(t.date)) throw new Error(`날짜가 올바르지 않아요: ${t.date}`)
  if (!Number.isSafeInteger(t.amount)) throw new Error('금액은 원 단위 정수여야 해요')
  if (!t.payment) throw new Error('결제수단이 없어요')
}
