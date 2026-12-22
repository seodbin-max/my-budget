/** 원 단위 정수를 "832,400원" 모양으로 바꾼다. */
export function formatWon(amount: number): string {
  return `${amount.toLocaleString('ko-KR')}원`
}

/** 입력칸의 글자를 원 단위 정수로 바꾼다. 숫자가 아니면 null. */
export function parseWon(text: string): number | null {
  const digits = text.replace(/[,\s원]/g, '')
  if (!/^\d+$/.test(digits)) return null
  const value = Number(digits)
  return Number.isSafeInteger(value) ? value : null
}

/** 좁은 자리에 쓰는 줄임. 1만 미만은 그대로, 100만 미만은 "2.9만", 그 이상은 "123만". 버림이다. */
export function compactWon(amount: number): string {
  const size = Math.abs(amount)
  if (size < 10_000) return amount.toLocaleString('ko-KR')
  const sign = amount < 0 ? '-' : ''
  if (size >= 1_000_000) return `${sign}${Math.trunc(size / 10_000).toLocaleString('ko-KR')}만`
  const tenth = Math.trunc(size / 1000)
  return `${sign}${Math.trunc(tenth / 10)}${tenth % 10 ? `.${tenth % 10}` : ''}만`
}
