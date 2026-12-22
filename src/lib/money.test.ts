import { describe, expect, it } from 'vitest'
import { formatWon, parseWon } from './money'

describe('formatWon', () => {
  it('천 단위 쉼표와 "원"을 붙인다', () => {
    expect(formatWon(832400)).toBe('832,400원')
    expect(formatWon(0)).toBe('0원')
    expect(formatWon(-32000)).toBe('-32,000원')
  })
})

describe('parseWon', () => {
  it('쉼표와 "원"이 있어도 읽는다', () => {
    expect(parseWon('12,345원')).toBe(12345)
    expect(parseWon('0')).toBe(0)
  })
  it('숫자가 아니거나 너무 크면 null', () => {
    expect(parseWon('')).toBeNull()
    expect(parseWon('12.5')).toBeNull()
    expect(parseWon('abc')).toBeNull()
    expect(parseWon('99999999999999999999')).toBeNull()
  })
})
