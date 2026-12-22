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
